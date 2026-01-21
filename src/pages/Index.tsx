import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { addMonths, subMonths, setMonth, setYear, format } from "date-fns";
import { Plus, Eye, LogIn, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import MonthYearPicker from "@/components/Calendar/MonthYearPicker";
import CalendarGrid from "@/components/Calendar/CalendarGrid";
import DiaryList from "@/components/Calendar/DiaryList";
import AddDiaryDialog from "@/components/Calendar/AddDiaryDialog";
import EditDiaryDialog from "@/components/Calendar/EditDiaryDialog";
import QuickViewDialog from "@/components/Calendar/QuickViewDialog";
import { DiaryEntry } from "@/types/diary";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const Index = () => {
  const navigate = useNavigate();
  const { user, loading, signOut } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [isAddDiaryOpen, setIsAddDiaryOpen] = useState(false);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DiaryEntry | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  // Fetch diary entries when user changes
  useEffect(() => {
    if (user) {
      fetchEntries();
    } else {
      setEntries([]);
    }
  }, [user]);

  const fetchEntries = async () => {
    const { data, error } = await supabase
      .from("diary_entries")
      .select("*")
      .order("entry_date", { ascending: false });

    if (error) {
      toast.error("Không thể tải nhật ký");
      console.error(error);
    } else {
      setEntries(data || []);
    }
  };

  const handlePrevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const handleNextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const handleToday = () => {
    setCurrentDate(new Date());
    setSelectedDate(new Date());
  };

  const handleMonthChange = (month: number) => {
    setCurrentDate(setMonth(currentDate, month));
  };

  const handleYearChange = (year: number) => {
    setCurrentDate(setYear(currentDate, year));
  };

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
  };

  const handleAddDiary = async (content: string, date: Date, images: File[]) => {
    if (!user) {
      toast.error("Vui lòng đăng nhập để viết nhật ký");
      return;
    }

    // Insert diary entry
    const { data: entryData, error: entryError } = await supabase
      .from("diary_entries")
      .insert({
        user_id: user.id,
        entry_date: format(date, "yyyy-MM-dd"),
        content,
      })
      .select()
      .single();

    if (entryError) {
      toast.error("Không thể lưu nhật ký");
      console.error(entryError);
      throw entryError;
    }

    // Upload images if any
    if (images.length > 0 && entryData) {
      for (const file of images) {
        const fileExt = file.name.split(".").pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `${user.id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("diary-images")
          .upload(filePath, file);

        if (uploadError) {
          console.error("Upload error:", uploadError);
          continue;
        }

        await supabase.from("diary_images").insert({
          diary_entry_id: entryData.id,
          user_id: user.id,
          file_path: filePath,
          file_name: file.name,
          file_size: file.size,
        });
      }
    }

    toast.success("Đã lưu nhật ký!");
    fetchEntries();
  };

  const handleEditEntry = (entry: DiaryEntry) => {
    setEditingEntry(entry);
    setIsEditDialogOpen(true);
  };

  const handleDeleteEntry = async (entryId: string) => {
    // First delete associated images from storage
    const { data: images } = await supabase
      .from("diary_images")
      .select("file_path")
      .eq("diary_entry_id", entryId);

    if (images && images.length > 0) {
      const filePaths = images.map((img) => img.file_path);
      await supabase.storage.from("diary-images").remove(filePaths);
    }

    // Delete the diary entry (images in DB will cascade delete)
    const { error } = await supabase
      .from("diary_entries")
      .delete()
      .eq("id", entryId);

    if (error) {
      toast.error("Không thể xóa nhật ký");
      console.error(error);
    } else {
      toast.success("Đã xóa nhật ký");
      fetchEntries();
    }
  };

  const handleSignOut = async () => {
    await signOut();
    toast.success("Đã đăng xuất");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Gradient background decoration */}
      <div className="fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 -left-40 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="container max-w-7xl mx-auto px-4 py-8 md:py-12">
        {/* Header with auth buttons */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            📔 Nhật Ký Của Tôi
          </h1>
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground mr-2">
                  <User className="w-4 h-4" />
                  <span className="max-w-[150px] truncate">{user.email}</span>
                </div>
                <Button variant="outline" size="sm" onClick={handleSignOut}>
                  <LogOut className="w-4 h-4 mr-2" />
                  Đăng xuất
                </Button>
              </>
            ) : (
              <Button onClick={() => navigate("/auth")}>
                <LogIn className="w-4 h-4 mr-2" />
                Đăng nhập
              </Button>
            )}
          </div>
        </div>

        <MonthYearPicker
          currentDate={currentDate}
          onMonthChange={handleMonthChange}
          onYearChange={handleYearChange}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onToday={handleToday}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Calendar Grid */}
          <div className="lg:col-span-2 animate-fade-in">
            <CalendarGrid
              currentDate={currentDate}
              entries={entries}
              onDateClick={handleDateClick}
              selectedDate={selectedDate}
            />
          </div>

          {/* Sidebar */}
          <div className="space-y-4 animate-fade-in" style={{ animationDelay: "0.1s" }}>
            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  if (!user) {
                    toast.error("Vui lòng đăng nhập để viết nhật ký");
                    return;
                  }
                  setIsAddDiaryOpen(true);
                }}
                className="flex-1 gap-2 h-12 text-base font-medium shadow-lg hover:shadow-xl transition-shadow"
                disabled={!selectedDate}
              >
                <Plus className="w-5 h-5" />
                Viết nhật ký
              </Button>
              <Button
                variant="outline"
                onClick={() => setIsQuickViewOpen(true)}
                className="h-12 px-4"
                title="Xem nhanh"
              >
                <Eye className="w-5 h-5" />
              </Button>
            </div>

            {/* Diary List */}
            <DiaryList
              entries={entries}
              selectedDate={selectedDate}
              onEdit={handleEditEntry}
              onDelete={handleDeleteEntry}
            />
          </div>
        </div>
      </div>

      {/* Add Diary Dialog */}
      <AddDiaryDialog
        open={isAddDiaryOpen}
        onOpenChange={setIsAddDiaryOpen}
        selectedDate={selectedDate}
        onAddDiary={handleAddDiary}
      />

      {/* Edit Diary Dialog */}
      <EditDiaryDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        entry={editingEntry}
        onUpdate={fetchEntries}
      />

      {/* Quick View Dialog */}
      <QuickViewDialog
        open={isQuickViewOpen}
        onOpenChange={setIsQuickViewOpen}
        entries={entries}
      />
    </div>
  );
};

export default Index;
