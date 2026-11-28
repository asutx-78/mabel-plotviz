package handler

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"sync"
	"time"
)

type NasaItem struct {
	Title       string `json:"title"`
	Date        string `json:"date"`
	Description string `json:"description"`
	ThumbUrl    string `json:"thumbUrl"`
	FullUrl     string `json:"fullUrl"`
	NasaId      string `json:"nasaId"`
}

var (
	nasaMu    sync.RWMutex
	nasaCache = make(map[string][]NasaItem)
)

func NasaHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "public, max-age=3600")

	q := r.URL.Query().Get("q")
	if q == "" {
		q = "Saturn Cassini"
	}

	nasaMu.RLock()
	if cached, ok := nasaCache[q]; ok {
		nasaMu.RUnlock()
		_ = json.NewEncoder(w).Encode(map[string]any{"query": q, "items": cached})
		return
	}
	nasaMu.RUnlock()

	apiURL := fmt.Sprintf("https://images-api.nasa.gov/search?q=%s&media_type=image&page_size=12", url.QueryEscape(q))
	client := &http.Client{Timeout: 8 * time.Second}
	resp, err := client.Get(apiURL)
	if err != nil {
		_ = json.NewEncoder(w).Encode(map[string]any{"query": q, "items": []NasaItem{}, "error": err.Error()})
		return
	}
	defer resp.Body.Close()

	var raw struct {
		Collection struct {
			Items []struct {
				Data []struct {
					Title       string `json:"title"`
					DateCreated string `json:"date_created"`
					Description string `json:"description"`
					NasaID      string `json:"nasa_id"`
				} `json:"data"`
				Links []struct {
					Href string `json:"href"`
					Rel  string `json:"rel"`
				} `json:"links"`
			} `json:"items"`
		} `json:"collection"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		_ = json.NewEncoder(w).Encode(map[string]any{"query": q, "items": []NasaItem{}, "error": err.Error()})
		return
	}

	items := make([]NasaItem, 0, len(raw.Collection.Items))
	for _, it := range raw.Collection.Items {
		if len(it.Data) == 0 || len(it.Links) == 0 {
			continue
		}
		d := it.Data[0]
		thumb := it.Links[0].Href
		full := thumb
		if d.NasaID != "" {
			full = fmt.Sprintf("https://images-assets.nasa.gov/image/%s/%s~orig.jpg", d.NasaID, d.NasaID)
		}
		dateStr := d.DateCreated
		if len(dateStr) > 10 {
			dateStr = dateStr[:10]
		}
		desc := d.Description
		if len(desc) > 220 {
			desc = desc[:217] + "..."
		}
		items = append(items, NasaItem{
			Title:       d.Title,
			Date:        dateStr,
			Description: desc,
			ThumbUrl:    thumb,
			FullUrl:     full,
			NasaId:      d.NasaID,
		})
	}

	nasaMu.Lock()
	nasaCache[q] = items
	nasaMu.Unlock()

	_ = json.NewEncoder(w).Encode(map[string]any{"query": q, "items": items})
}
