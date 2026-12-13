package server

import (
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/nurashi/EDI-identifier/backend/internal/compare"
	"github.com/nurashi/EDI-identifier/backend/internal/extract"
	"github.com/nurashi/EDI-identifier/backend/internal/library"
)

const maxUploadBytes = 32 << 20

type handlers struct {
	library *library.Library
}

type guideUpload struct {
	File           *multipart.FileHeader `form:"file" binding:"required"`
	Partner        string                `form:"partner" binding:"required"`
	PartnerRole    string                `form:"partner_role" binding:"required,oneof=shipper 3pl carrier other"`
	TransactionSet string                `form:"transaction_set" binding:"required,len=3,number"`
	Version        string                `form:"version" binding:"required,len=6,number"`
	Revision       string                `form:"revision"`
	RevisionDate   string                `form:"revision_date" binding:"omitempty,datetime=2006-01-02"`
	URL            string                `form:"url" binding:"omitempty,http_url"`
}

type guidePair struct {
	Left  string `form:"left" binding:"required"`
	Right string `form:"right" binding:"required"`
}

func (h handlers) listGuides(c *gin.Context) {
	versions, err := h.library.Versions(c.Request.Context())
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, versions)
}

func (h handlers) importGuide(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxUploadBytes)
	var upload guideUpload
	if err := c.ShouldBind(&upload); err != nil {
		fail(c, bindingError(err))
		return
	}
	pdf, err := readFile(upload.File)
	if err != nil {
		fail(c, err)
		return
	}
	version, created, err := h.library.Import(c.Request.Context(), compare.Meta{
		Partner:        upload.Partner,
		PartnerRole:    upload.PartnerRole,
		TransactionSet: upload.TransactionSet,
		Version:        upload.Version,
		Revision:       upload.Revision,
		RevisionDate:   upload.RevisionDate,
		Source:         compare.Source{URL: upload.URL},
	}, pdf)
	if err != nil {
		fail(c, err)
		return
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	c.JSON(status, version)
}

func (h handlers) getGuide(c *gin.Context) {
	guide, err := h.library.Guide(c.Request.Context(), c.Param("id"))
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, guide)
}

func (h handlers) getGuidePDF(c *gin.Context) {
	path, err := h.library.PDFPath(c.Request.Context(), c.Param("id"))
	if err != nil {
		fail(c, err)
		return
	}
	c.Header("Content-Type", "application/pdf")
	c.File(path)
}

func (h handlers) compareGuides(c *gin.Context) {
	report, err := h.report(c)
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, report)
}

func (h handlers) exportComparison(c *gin.Context) {
	report, err := h.report(c)
	if err != nil {
		fail(c, err)
		return
	}
	name := fmt.Sprintf("%s_%s.csv", report.Left, report.Right)
	c.Header("Content-Type", "text/csv; charset=utf-8")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%q", name))
	if err := compare.WriteCSV(c.Writer, []compare.Report{report}); err != nil {
		slog.Error("write csv", "err", err)
	}
}

func (h handlers) report(c *gin.Context) (compare.Report, error) {
	var pair guidePair
	if err := c.ShouldBindQuery(&pair); err != nil {
		return compare.Report{}, bindingError(err)
	}
	return h.library.Compare(c.Request.Context(), pair.Left, pair.Right)
}

func readFile(header *multipart.FileHeader) ([]byte, error) {
	f, err := header.Open()
	if err != nil {
		return nil, err
	}
	defer f.Close()
	return io.ReadAll(f)
}

func fail(c *gin.Context, err error) {
	status, message := http.StatusInternalServerError, "internal error"
	if request, ok := errors.AsType[*requestError](err); ok {
		status, message = request.status, request.message
	} else if input, ok := errors.AsType[*library.InputError](err); ok {
		status, message = http.StatusUnprocessableEntity, input.Reason
	} else if errors.Is(err, library.ErrNotFound) || errors.Is(err, library.ErrMissingPDF) {
		status, message = http.StatusNotFound, err.Error()
	} else if errors.Is(err, extract.ErrUnavailable) {
		status, message = http.StatusBadGateway, "extraction service is not available"
	} else if errors.Is(err, extract.ErrTooSlow) {
		status, message = http.StatusGatewayTimeout, err.Error()
	}
	if status >= http.StatusInternalServerError {
		slog.Error("request failed", "path", c.FullPath(), "err", err)
	}
	c.JSON(status, gin.H{"error": message})
}
