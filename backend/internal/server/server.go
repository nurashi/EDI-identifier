package server

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/nurashi/EDI-identifier/backend/internal/library"
)

func New(lib *library.Library) *gin.Engine {
	r := gin.New()
	r.Use(gin.Recovery())
	r.GET("/healthz", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})

	h := handlers{lib}
	api := r.Group("/api")
	api.GET("/guides", h.listGuides)
	api.POST("/guides", h.importGuide)
	api.GET("/guides/:id", h.getGuide)
	api.GET("/guides/:id/pdf", h.getGuidePDF)
	api.GET("/comparison", h.compareGuides)
	api.GET("/comparison.csv", h.exportComparison)
	return r
}
