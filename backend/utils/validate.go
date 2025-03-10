package utils

import (
	"reflect"
	"time"
)

func HasEmptyFields(s interface{}) bool {
	v := reflect.ValueOf(s)

	for i := 0; i < v.NumField(); i++ {
		field := v.Field(i)

		switch field.Kind() {
		case reflect.String:
			if field.String() == "" {
				return true
			}
		case reflect.Struct:
			if field.Type() == reflect.TypeOf(time.Time{}) && field.Interface().(time.Time).IsZero() {
				return true
			}
		case reflect.Array, reflect.Slice:
			if field.Len() == 0 {
				return true
			}
		}

	}
	return false
}
