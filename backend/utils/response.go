package utils

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"runtime"
)

func RespondWithJSON(w http.ResponseWriter, code int, payload interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)

	err := json.NewEncoder(w).Encode(payload)
	if err != nil {
		log.Printf("Error encoding JSON response: %v", err)
	}
}
func RespondWithError(w http.ResponseWriter, code int, message string) {
	_, file, line, ok := runtime.Caller(1)
	origin := "unknown"
	if ok {
		origin = fmt.Sprintf("%s:%d", file, line)
	}

	log.Printf("Error %d: %s (origin: %s)", code, message, origin)

	RespondWithJSON(w, code, map[string]interface{}{
		"status":  "error",
		"message": message,
	})
}

func RespondWithSuccess(w http.ResponseWriter, code int, data interface{}) {
	RespondWithJSON(w, code, map[string]interface{}{
		"status": "success",
		"data":   data,
	})
}
