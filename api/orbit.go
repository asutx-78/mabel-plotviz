package handler

import (
	"encoding/binary"
	"encoding/json"
	"fmt"
	"math"
	"math/big"
	"net/http"
	"strconv"
	"strings"
)

type OrbitRequest struct {
	Re        string  `json:"re"`
	Im        string  `json:"im"`
	Zoom      string  `json:"zoom"`
	MaxIter   int     `json:"maxIter"`
	Bailout   float64 `json:"bailout"`
	Precision uint    `json:"precision"`
}

func Handler(w http.ResponseWriter, r *http.Request) {
	if strings.HasPrefix(r.URL.Path, "/api/nasa") {
		NasaHandler(w, r)
		return
	}
	if r.Method != http.MethodPost && r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req OrbitRequest
	if r.Method == http.MethodPost {
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, fmt.Sprintf("invalid json: %v", err), http.StatusBadRequest)
			return
		}
	} else {
		q := r.URL.Query()
		req.Re = q.Get("re")
		req.Im = q.Get("im")
		req.Zoom = q.Get("zoom")
		req.MaxIter, _ = strconv.Atoi(q.Get("maxIter"))
		req.Bailout, _ = strconv.ParseFloat(q.Get("bailout"), 64)
		p, _ := strconv.Atoi(q.Get("precision"))
		if p > 0 {
			req.Precision = uint(p)
		}
	}

	if req.Re == "" {
		req.Re = "0"
	}
	if req.Im == "" {
		req.Im = "0"
	}
	if req.MaxIter <= 0 {
		req.MaxIter = 1000
	}
	if req.MaxIter > 50000 {
		req.MaxIter = 50000
	}
	if req.Bailout <= 0 {
		req.Bailout = 16.0
	}
	if req.Zoom != "" {
		if zf, ok := new(big.Float).SetPrec(64).SetString(req.Zoom); ok && zf.Sign() > 0 {
			zf64, _ := zf.Float64()
			if zf64 > 1 && !math.IsInf(zf64, 0) {
				needed := uint(math.Ceil(math.Log2(zf64))) + 128
				if needed > req.Precision {
					req.Precision = needed
				}
			}
		}
	}
	if req.Precision < 128 {
		req.Precision = 128
	}
	if req.Precision > 4096 {
		req.Precision = 4096
	}

	cRe, ok := new(big.Float).SetPrec(req.Precision).SetString(req.Re)
	if !ok {
		http.Error(w, "invalid re coordinate", http.StatusBadRequest)
		return
	}
	cIm, ok := new(big.Float).SetPrec(req.Precision).SetString(req.Im)
	if !ok {
		http.Error(w, "invalid im coordinate", http.StatusBadRequest)
		return
	}

	bailoutSq := req.Bailout * req.Bailout
	if bailoutSq < 1e6 {
		bailoutSq = 1e6
	}

	zRe := new(big.Float).SetPrec(req.Precision).SetFloat64(0)
	zIm := new(big.Float).SetPrec(req.Precision).SetFloat64(0)
	zRe2 := new(big.Float).SetPrec(req.Precision)
	zIm2 := new(big.Float).SetPrec(req.Precision)
	twoZReIm := new(big.Float).SetPrec(req.Precision)
	tmp := new(big.Float).SetPrec(req.Precision)

	orbit := make([]float32, 0, (req.MaxIter+1)*2)
	escaped := uint32(0)

	for i := 0; i <= req.MaxIter; i++ {
		if r.Context().Err() != nil {
			return
		}

		fRe, _ := zRe.Float32()
		fIm, _ := zIm.Float32()
		orbit = append(orbit, fRe, fIm)

		dRe, _ := zRe.Float64()
		dIm, _ := zIm.Float64()
		if math.IsNaN(dRe) || math.IsNaN(dIm) || dRe*dRe+dIm*dIm > bailoutSq {
			escaped = 1
			break
		}

		zRe2.Mul(zRe, zRe)
		zIm2.Mul(zIm, zIm)

		twoZReIm.Mul(zRe, zIm)
		twoZReIm.Mul(twoZReIm, tmp.SetFloat64(2.0))

		tmp.Sub(zRe2, zIm2)
		zRe.Add(tmp, cRe)
		zIm.Add(twoZReIm, cIm)
	}

	count := uint32(len(orbit) / 2)

	if r.URL.Query().Get("format") == "json" {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"count":   count,
			"escaped": escaped == 1,
			"orbit":   orbit,
		})
		return
	}

	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Cache-Control", "no-store")

	buf := make([]byte, 8+len(orbit)*4)
	binary.LittleEndian.PutUint32(buf[0:4], count)
	binary.LittleEndian.PutUint32(buf[4:8], escaped)
	for i, v := range orbit {
		binary.LittleEndian.PutUint32(buf[8+i*4:12+i*4], math.Float32bits(v))
	}
	_, _ = w.Write(buf)
}
