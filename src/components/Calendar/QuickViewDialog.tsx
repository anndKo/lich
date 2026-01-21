import { useState, useEffect, useMemo, useCallback, memo } from "react";
import { format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Calendar, Clock, BookOpen, ChevronDown, ChevronUp, Image as ImageIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DiaryEntry } from "@/types/diary";
import { useImageCache } from "@/hooks/useImageCache";
import ImageViewer from "./ImageViewer";

interface QuickViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: DiaryEntry[];
}

const QuickViewDialog = ({ open, onOpenChange, entries }: QuickViewDialogProps) => {
  const [expandedEntries, setExpandedEntries] = useState<Set<string>>(new Set());
  const { fetchImagesForEntry, isLoading, getEntryImages } = useImageCache();
  const [viewerState, setViewerState] = useState<{ images: { url: string; name: string }[]; index: number } | null>(null);

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => new Date(b.entry_date).getTime() - new Date(a.entry_date).getTime()),
    [entries]
  );

  const toggleEntry = useCallback(async (entryId: string) => {
    setExpandedEntries((prev) => {
      const newExpanded = new Set(prev);
      if (newExpanded.has(entryId)) {
        newExpanded.delete(entryId);
      } else {
        newExpanded.add(entryId);
        // Load images if not already loaded
        fetchImagesForEntry(entryId);
      }
      return newExpanded;
    });
  }, [fetchImagesForEntry]);

  const openImageViewer = useCallback((entryId: string, imageIndex: number) => {
    const entry = getEntryImages(entryId);
    if (entry.urls.length > 0) {
      const images = entry.images.map((img, idx) => ({
        url: entry.urls[idx],
        name: img.file_name,
      }));
      setViewerState({ images, index: imageIndex });
    }
  }, [getEntryImages]);

  const handleCloseViewer = useCallback(() => setViewerState(null), []);

  // Reset expanded state when dialog closes
  useEffect(() => {
    if (!open) {
      setExpandedEntries(new Set());
      setViewerState(null);
    }
  }, [open]);

  return (
    <>
      <Dialog open={open && !viewerState} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-primary" />
              Xem nhanh tất cả nhật ký
            </DialogTitle>
          </DialogHeader>

          <ScrollArea className="h-[60vh] pr-4 mt-4">
            {sortedEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[200px] text-muted-foreground">
                <BookOpen className="w-12 h-12 mb-3 opacity-20" />
                <p className="text-sm">Chưa có nhật ký nào</p>
              </div>
            ) : (
              <div className="space-y-4">
                {sortedEntries.map((entry) => {
                  const isExpanded = expandedEntries.has(entry.id);
                  const entryData = getEntryImages(entry.id);
                  const images = entryData.images;
                  const urls = entryData.urls;
                  const loading = isLoading(entry.id);

                  return (
                    <div
                      key={entry.id}
                      className="p-4 rounded-xl border bg-card hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-4 h-4" />
                            <span className="font-medium">
                              {format(parseISO(entry.entry_date), "EEEE, d MMMM yyyy", { locale: vi })}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4" />
                            <span>{format(parseISO(entry.created_at), "HH:mm", { locale: vi })}</span>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleEntry(entry.id)}
                          className="flex items-center gap-1"
                        >
                          <ImageIcon className="w-4 h-4" />
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </Button>
                      </div>
                      <p className="text-foreground whitespace-pre-wrap">{entry.content}</p>

                      {isExpanded && (
                        <div className="mt-4 pt-4 border-t">
                          {loading ? (
                            <div className="flex items-center justify-center py-4">
                              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                            </div>
                          ) : images.length > 0 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {images.map((image, idx) => (
                                <button
                                  key={image.id}
                                  onClick={() => openImageViewer(entry.id, idx)}
                                  className="aspect-square rounded-lg overflow-hidden hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-primary"
                                >
                                  <img
                                    src={urls[idx]}
                                    alt={image.file_name}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                  />
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground text-center py-2">Không có ảnh nào</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {viewerState && (
        <ImageViewer
          images={viewerState.images}
          initialIndex={viewerState.index}
          onClose={handleCloseViewer}
        />
      )}
    </>
  );
};

export default memo(QuickViewDialog);
