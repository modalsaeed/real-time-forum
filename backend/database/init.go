package database

import (
	"database/sql"
	"fmt"
	"log"
	"os"

	_ "github.com/mattn/go-sqlite3"
)

func Connect(dbfile string) (*sql.DB, error) {
	db, err := sql.Open("sqlite3", dbfile)
	if err != nil {
		return nil, err
	}

	err = db.Ping()
	if err != nil {
		return nil, err
	}

	log.Println("Connected to the database successfully")
	return db, nil
}

func InitializeDB(db *sql.DB, schemaFile string) error {
	schema, err := os.ReadFile(schemaFile)
	if err != nil {
		return fmt.Errorf("Failed to read schema file: %w", err)
	}
	_, err = db.Exec(string(schema))
	if err != nil {
		return fmt.Errorf("Failed to initialize database schema: %w", err)
	}

	log.Println("Database schema initialized successfully")
	return nil
}

func CleanupAllSessions(db *sql.DB) error {
	_, err := db.Exec(`DELETE FROM sessions`)
	if err != nil {
		return fmt.Errorf("Failed to delete all sessions: %w", err)
	}
	return nil
}
