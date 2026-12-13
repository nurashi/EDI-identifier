package server

import (
	"errors"
	"net/http"
	"reflect"
	"strings"

	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
)

type requestError struct {
	status  int
	message string
}

func (e *requestError) Error() string { return e.message }

func init() {
	binding.Validator.Engine().(*validator.Validate).RegisterTagNameFunc(func(f reflect.StructField) string {
		return f.Tag.Get("form")
	})
}

func bindingError(err error) error {
	if _, ok := errors.AsType[*http.MaxBytesError](err); ok {
		return &requestError{http.StatusRequestEntityTooLarge, "PDF is too large"}
	}
	fields, ok := errors.AsType[validator.ValidationErrors](err)
	if !ok {
		return &requestError{http.StatusBadRequest, "malformed request"}
	}
	problems := make([]string, len(fields))
	for i, f := range fields {
		problem := "is not valid"
		if f.Tag() == "required" {
			problem = "is required"
		}
		problems[i] = f.Field() + " " + problem
	}
	return &requestError{http.StatusBadRequest, strings.Join(problems, ", ")}
}
