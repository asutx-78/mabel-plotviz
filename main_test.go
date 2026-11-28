package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	handler "github.com/asutx-78/mabel-plotviz/api"
)

func TestHandleOrbitBinaryAndJSON(t *testing.T) {
	payload := handler.OrbitRequest{
		Re:        "-0.743643887037158704752191506114774",
		Im:        "0.131825904205311970493132056385139",
		MaxIter:   500,
		Bailout:   16,
		Precision: 192,
	}
	body, err := json.Marshal(payload)
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}

	req := httptest.NewRequest(http.MethodPost, "/api/orbit", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	handler.Handler(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	raw := rec.Body.Bytes()
	if len(raw) < 8 {
		t.Fatalf("binary response too short: %d bytes", len(raw))
	}
	count := binary.LittleEndian.Uint32(raw[0:4])
	if count == 0 || len(raw) != 8+int(count)*8 {
		t.Fatalf("unexpected binary layout: count=%d len=%d", count, len(raw))
	}

	reqJSON := httptest.NewRequest(http.MethodPost, "/api/orbit?format=json", bytes.NewReader(body))
	reqJSON.Header.Set("Content-Type", "application/json")
	recJSON := httptest.NewRecorder()
	handler.Handler(recJSON, reqJSON)

	if recJSON.Code != http.StatusOK {
		t.Fatalf("expected 200 for json, got %d", recJSON.Code)
	}
	var parsed struct {
		Count   int       `json:"count"`
		Escaped bool      `json:"escaped"`
		Orbit   []float32 `json:"orbit"`
	}
	if err := json.Unmarshal(recJSON.Body.Bytes(), &parsed); err != nil {
		t.Fatalf("unmarshal json: %v", err)
	}
	if parsed.Count != int(count) || len(parsed.Orbit) != parsed.Count*2 {
		t.Fatalf("json count mismatch: count=%d orbitLen=%d", parsed.Count, len(parsed.Orbit))
	}
}
