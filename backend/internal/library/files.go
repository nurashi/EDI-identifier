package library

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
)

var ErrMissingPDF = errors.New("PDF of the guide is missing")

type files struct {
	dir string
}

func (f files) path(sha256 string) string {
	return filepath.Join(f.dir, sha256+".pdf")
}

func (f files) stored(sha256 string) (string, error) {
	p := f.path(sha256)
	_, err := os.Stat(p)
	switch {
	case errors.Is(err, fs.ErrNotExist):
		return "", ErrMissingPDF
	case err != nil:
		return "", err
	}
	return p, nil
}

func (f files) remove(sha256 string) error {
	return os.Remove(f.path(sha256))
}

func (f files) save(sha256 string, pdf []byte) error {
	tmp, err := os.CreateTemp(f.dir, "upload-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.Write(pdf); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), f.path(sha256))
}
