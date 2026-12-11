import {
  Alert,
  Box,
  CircularProgress,
  IconButton,
  Paper,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ChevronLeft,
  ChevronRight,
  FitScreenOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from "@mui/icons-material";
import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export default function PDFViewer({
  pdfUrl,
  actions = { previous: "Previous page", next: "Next page" },
  labels = {
    page: "Page",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fit: "Fit width",
    loading: "Loading PDF",
    error: "The PDF could not be displayed.",
  },
  onPageChanged,
  onPageLoaded,
  onError,
  className = "w-full",
  pageClassName = "",
}: {
  pdfUrl: string;
  actions?: { previous: string; next: string };
  labels?: {
    page: string;
    zoomIn: string;
    zoomOut: string;
    fit: string;
    loading: string;
    error: string;
  };
  onPageChanged?: (pageNumber: number, numPages: number) => void;
  onPageLoaded?: () => void;
  onError?: () => void;
  className?: string;
  pageClassName?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setPageNumber(1);
    setNumPages(0);
    setZoom(1);
    setFailed(false);
  }, [pdfUrl]);
  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (numPages) onPageChanged?.(pageNumber, numPages);
  }, [pageNumber, numPages, onPageChanged]);
  const fail = () => {
    setFailed(true);
    onError?.();
  };
  const loading = (
    <div
      role="status"
      className="flex items-center justify-center gap-12 py-48"
    >
      <CircularProgress size={24} />
      <Typography>{labels.loading}</Typography>
    </div>
  );
  return (
    <Paper
      ref={container}
      variant="outlined"
      className={`${className} overflow-hidden rounded-16`}
      data-testid="pdf-viewer"
    >
      <div className="flex flex-wrap items-center justify-between gap-8 border-b border-divider p-8 sm:px-16">
        <div className="flex items-center gap-4" dir="ltr">
          <Tooltip title={actions.previous}>
            <span>
              <IconButton
                aria-label={actions.previous}
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((value) => value - 1)}
              >
                <ChevronLeft />
              </IconButton>
            </span>
          </Tooltip>
          <Typography
            className="min-w-72 text-center text-13"
            aria-live="polite"
          >
            {labels.page} {numPages ? `${pageNumber} / ${numPages}` : "—"}
          </Typography>
          <Tooltip title={actions.next}>
            <span>
              <IconButton
                aria-label={actions.next}
                disabled={!numPages || pageNumber >= numPages}
                onClick={() => setPageNumber((value) => value + 1)}
              >
                <ChevronRight />
              </IconButton>
            </span>
          </Tooltip>
        </div>
        <div className="flex items-center gap-4" dir="ltr">
          <Tooltip title={labels.zoomOut}>
            <span>
              <IconButton
                aria-label={labels.zoomOut}
                disabled={!numPages || zoom <= 0.5}
                onClick={() => setZoom((value) => value - 0.25)}
              >
                <ZoomOutOutlined />
              </IconButton>
            </span>
          </Tooltip>
          <Typography className="min-w-40 text-center text-12">
            {Math.round(zoom * 100)}%
          </Typography>
          <Tooltip title={labels.zoomIn}>
            <span>
              <IconButton
                aria-label={labels.zoomIn}
                disabled={!numPages || zoom >= 2}
                onClick={() => setZoom((value) => value + 0.25)}
              >
                <ZoomInOutlined />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={labels.fit}>
            <span>
              <IconButton
                aria-label={labels.fit}
                disabled={!numPages}
                onClick={() => setZoom(1)}
              >
                <FitScreenOutlined />
              </IconButton>
            </span>
          </Tooltip>
        </div>
      </div>
      <Box
        className="h-[62vh] min-h-256 overflow-auto p-12 sm:p-20"
        sx={{ bgcolor: "action.hover" }}
      >
        {failed ? (
          <Alert severity="warning">{labels.error}</Alert>
        ) : (
          <Document
            file={pdfUrl}
            loading={loading}
            error={<Alert severity="warning">{labels.error}</Alert>}
            onLoadError={fail}
            onLoadSuccess={({ numPages: count }) => setNumPages(count)}
            className="mx-auto w-fit"
          >
            {!!numPages && (
              <Page
                key={`${pdfUrl}-${pageNumber}`}
                pageNumber={pageNumber}
                width={Math.max(160, Math.min(width - 40, 500)) * zoom}
                className={`${pageClassName} shadow-md bg-white`}
                loading={loading}
                renderTextLayer={false}
                renderAnnotationLayer={false}
                onRenderError={fail}
                onRenderSuccess={onPageLoaded}
              />
            )}
          </Document>
        )}
      </Box>
    </Paper>
  );
}
