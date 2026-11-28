package main

import (
	"log"
	"net/http"
	"os"

	handler "github.com/asutx-78/mabel-plotviz/api"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/api/orbit", handler.Handler)
	mux.HandleFunc("/api/nasa", handler.NasaHandler)
	mux.Handle("/", http.FileServer(http.Dir("public")))

	addr := ":" + port
	log.Printf("Mabel PlotViz listening on http://localhost%s", addr)
	if err := http.ListenAndServe(addr, mux); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
