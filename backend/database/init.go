package database

import (
	"database/sql"
	"fmt"
	"log"
	"os"

	_ "github.com/mattn/go-sqlite3"
)

var DB *sql.DB

func InitializeDB(dbfile, schemaFile string) error {
	DB, err := sql.Open("sqlite3", dbfile)
	if err != nil {
		return err
	}

	err = DB.Ping()
	if err != nil {
		return err
	}

	log.Println("Connected to the database successfully")

	schema, err := os.ReadFile(schemaFile)
	if err != nil {
		return fmt.Errorf("Failed to read schema file: %w", err)
	}
	_, err = DB.Exec(string(schema))
	if err != nil {
		return fmt.Errorf("Failed to initialize database schema: %w", err)
	}

	log.Println("Database schema initialized successfully")
	return nil
}

func CloseDB() {
	if DB != nil {
		DB.Close()
	}
}
