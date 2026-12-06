package library

import (
	"os"
	"path/filepath"
)

type files struct {
	dir string
}

func (f files) path(sha256 string) string {
	return filepath.Join(f.dir, sha256+".pdf")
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
