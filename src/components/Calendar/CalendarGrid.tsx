import { useMemo, useCallback, memo } from "react";
import { 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  format,
  parseISO,
  addDays
} from "date-fns";
import { cn } from "@/lib/utils";
import { getLunarDayForDate } from "@/lib/lunarCalendar";
import { DiaryEntry } from "@/types/diary";

interface CalendarGridProps {
  currentDate: Date;
  entries: DiaryEntry[];
  onDateClick: (date: Date) => void;
  selectedDate: Date | null;
}

// Monday first, Sunday at end
const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

interface DayCellProps {
  day: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  hasDiary: boolean;
  lunarDay: number;
  onClick: () => void;
}

const DayCell = memo(({ day, isCurrentMonth, isToday, isSelected, hasDiary, lunarDay, onClick }: DayCellProps) => {
  const isSunday = day.getDay() === 0;

  return (
    <button
      onClick={onClick}
      className={cn(
        "relative aspect-square p-1 md:p-2 rounded-xl transition-all duration-200 hover:bg-accent group flex flex-col items-center justify-center",
        !isCurrentMonth && "text-muted-foreground/40",
        isSelected && "bg-primary text-primary-foreground hover:bg-primary",
        isToday && !isSelected && "ring-2 ring-primary ring-offset-2",
        hasDiary && !isSelected && "bg-diary-highlight hover:bg-diary-highlight-hover"
      )}
    >
      <span
        className={cn(
          "text-sm md:text-base font-medium",
          isToday && !isSelected && "text-primary font-bold",
          isSunday && isCurrentMonth && !isSelected && "text-destructive"
        )}
      >
        {format(day, "d")}
      </span>
      
      <span
        className={cn(
          "absolute bottom-0.5 right-1 text-[9px] md:text-[10px] font-medium",
          isSelected ? "text-primary-foreground/70" : "text-destructive/70"
        )}
      >
        {lunarDay}
      </span>
      
      {hasDiary && (
        <div
          className={cn(
            "absolute top-1 right-1 w-1.5 h-1.5 rounded-full",
            isSelected ? "bg-primary-foreground" : "bg-diary-indicator"
          )}
        />
      )}
    </button>
  );
});

DayCell.displayName = "DayCell";

const CalendarGrid = ({ currentDate, entries, onDateClick, selectedDate }: CalendarGridProps) => {
  const today = useMemo(() => new Date(), []);
  
  // Create a Set for O(1) lookup of diary dates
  const diaryDates = useMemo(() => {
    return new Set(entries.map((entry) => entry.entry_date));
  }, [entries]);

  const days = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    
    const startDay = monthStart.getDay();
    const daysFromMonday = startDay === 0 ? 6 : startDay - 1;
    const calendarStart = addDays(monthStart, -daysFromMonday);
    
    const endDay = monthEnd.getDay();
    const daysToSunday = endDay === 0 ? 0 : 7 - endDay;
    const calendarEnd = addDays(monthEnd, daysToSunday);
    
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [currentDate]);

  const hasEntryForDay = useCallback((date: Date) => {
    return diaryDates.has(format(date, "yyyy-MM-dd"));
  }, [diaryDates]);

  const handleDateClick = useCallback((day: Date) => {
    onDateClick(day);
  }, [onDateClick]);

  return (
    <div className="bg-card rounded-2xl shadow-calendar p-4 md:p-6">
      <div className="grid grid-cols-7 mb-4">
        {WEEKDAYS.map((day, index) => (
          <div
            key={day}
            className={cn(
              "text-center text-sm font-medium py-2",
              index === 6 ? "text-destructive" : "text-muted-foreground"
            )}
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => (
          <DayCell
            key={day.toISOString()}
            day={day}
            isCurrentMonth={isSameMonth(day, currentDate)}
            isToday={isSameDay(day, today)}
            isSelected={selectedDate ? isSameDay(day, selectedDate) : false}
            hasDiary={hasEntryForDay(day)}
            lunarDay={getLunarDayForDate(day)}
            onClick={() => handleDateClick(day)}
          />
        ))}
      </div>
    </div>
  );
};

export default memo(CalendarGrid);
