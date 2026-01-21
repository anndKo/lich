import { useState, useEffect, useMemo, useCallback, memo } from "react";
import { format, isSameDay, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import { BookOpen, Clock, Calendar, Pencil, Trash2, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { DiaryEntry, DiaryImage } from "@/types/diary";
import { useImageCache } from "@/hooks/useImageCache";
import ImageViewer from "./ImageViewer";

interface DiaryListProps {
  entries: DiaryEntry[];
  selectedDate: Date | null;
  onEdit: (entry: DiaryEntry) => void;
  onDelete: (entryId: string) => void;
}

interface DiaryItemProps {
  entry: DiaryEntry;
  images: DiaryImage[];
  urls: string[];
  isLoading: boolean;
  onEdit: (entry: DiaryEntry) => void;
  onDelete: (entryId: string) => void;
  onImageClick: (entryId: string, index: number) => void;
}

const DiaryItem = memo(({ entry, images, urls, isLoading, onEdit, onDelete, onImageClick }: DiaryItemProps) => (
  <div className="p-3 rounded-lg bg-accent/50 hover:bg-accent transition-colors group">
    <div className="flex items-center justify-between mb-2">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Calendar className="w-3 h-3" />
        <span>{format(parseISO(entry.entry_date), "d/M/yyyy", { locale: vi })}</span>
        <Clock className="w-3 h-3 ml-2" />
        <span>{format(parseISO(entry.created_at), "HH:mm", { locale: vi })}</span>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(entry)}>
          <Pencil className="w-3.5 h-3.5" />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive">
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Xóa nhật ký?</AlertDialogTitle>
              <AlertDialogDescription>
                Bạn có chắc chắn muốn xóa nhật ký này? Hành động này không thể hoàn tác.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Hủy</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => onDelete(entry.id)}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Xóa
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
    
    <p className="text-sm line-clamp-3 mb-2">{entry.content}</p>
    
    {isLoading ? (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="w-3 h-3 animate-spin" />
        <span>Đang tải ảnh...</span>
      </div>
    ) : images.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-2">
        {images.slice(0, 4).map((image, idx) => (
          <button
            key={image.id}
            onClick={() => onImageClick(entry.id, idx)}
            className="relative w-12 h-12 rounded-md overflow-hidden hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <img
              src={urls[idx]}
              alt={image.file_name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            {idx === 3 && images.length > 4 && (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-xs font-medium">
                +{images.length - 4}
              </div>
            )}
          </button>
        ))}
      </div>
    )}
  </div>
));

DiaryItem.displayName = "DiaryItem";

const DiaryList = ({ entries, selectedDate, onEdit, onDelete }: DiaryListProps) => {
  const { entryImages, fetchImagesForEntries, isLoading, getEntryImages } = useImageCache();
  const [viewerState, setViewerState] = useState<{ images: { url: string; name: string }[]; index: number } | null>(null);

  const displayEntries = useMemo(() => {
    if (selectedDate) {
      return entries.filter((entry) => isSameDay(parseISO(entry.entry_date), selectedDate));
    }
    return [...entries]
      .sort((a, b) => new Date(b.entry_date).getTime() - new Date(a.entry_date).getTime())
      .slice(0, 5);
  }, [entries, selectedDate]);

  const entryIds = useMemo(() => displayEntries.map((e) => e.id), [displayEntries]);

  // Fetch images for displayed entries
  useEffect(() => {
    if (entryIds.length > 0) {
      fetchImagesForEntries(entryIds);
    }
  }, [entryIds.join(","), fetchImagesForEntries]);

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

  return (
    <>
      <Card className="shadow-calendar">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            {selectedDate ? format(selectedDate, "d MMMM", { locale: vi }) : "Nhật ký gần đây"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px] pr-4">
            {displayEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[200px] text-muted-foreground">
                <BookOpen className="w-12 h-12 mb-3 opacity-20" />
                <p className="text-sm">
                  {selectedDate ? "Chưa có nhật ký nào cho ngày này" : "Chưa có nhật ký nào"}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {displayEntries.map((entry) => {
                  const entryData = getEntryImages(entry.id);
                  return (
                    <DiaryItem
                      key={entry.id}
                      entry={entry}
                      images={entryData.images}
                      urls={entryData.urls}
                      isLoading={isLoading(entry.id)}
                      onEdit={onEdit}
                      onDelete={onDelete}
                      onImageClick={openImageViewer}
                    />
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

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

export default memo(DiaryList);
