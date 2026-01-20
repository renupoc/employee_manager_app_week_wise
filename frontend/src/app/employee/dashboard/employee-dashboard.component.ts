import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AttendanceService } from '../../core/services/attendance.service';
import { EmployeeService } from '../../core/services/employee.service';

interface CalendarDay {
  date: Date;
  day: number;
  isWeekend: boolean;
  isSelected: boolean;
}

interface WeekSummary {
  weekNumber: number;
  start: Date;
  end: Date;
  totalWorkingDays: number;
  selectedDays: number;
}

@Component({
  selector: 'app-employee-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './employee-dashboard.component.html',
  styleUrls: ['./employee-dashboard.component.css']
})
export class EmployeeDashboardComponent implements OnInit {

  user: any;

  months = [
    { label: 'January', value: 1 },
    { label: 'February', value: 2 },
    { label: 'March', value: 3 },
    { label: 'April', value: 4 },
    { label: 'May', value: 5 },
    { label: 'June', value: 6 },
    { label: 'July', value: 7 },
    { label: 'August', value: 8 },
    { label: 'September', value: 9 },
    { label: 'October', value: 10 },
    { label: 'November', value: 11 },
    { label: 'December', value: 12 }
  ];

  years: number[] = [];
  weeks: WeekSummary[] = [];

  // ✅ FIXED TYPES
  selectedMonth: number | null = null;
  selectedYear: number | null = null;

  daysInMonth = 0;
  weekdaysInMonth = 0;
  workedDays = 0;

  calendarDays: CalendarDay[] = [];

  constructor(
    private attendanceService: AttendanceService,
    private employeeService: EmployeeService
  ) {}

  ngOnInit(): void {
    this.generateYears();

    const storedUser = localStorage.getItem('loggedInUser');
    if (storedUser) {
      this.user = JSON.parse(storedUser);
      return;
    }

    alert('Session expired. Please login again.');
    this.logout();
  }

  generateYears() {
    const currentYear = new Date().getFullYear();
    this.years = Array.from({ length: 10 }, (_, i) => currentYear - 2 + i);
  }

  onMonthOrYearChange() {
    if (this.selectedMonth === null || this.selectedYear === null) return;

    this.daysInMonth = new Date(
      this.selectedYear,
      this.selectedMonth,
      0
    ).getDate();

    this.weekdaysInMonth = this.calculateWeekdays(
      this.selectedYear,
      this.selectedMonth
    );

    this.generateCalendar();
    this.generateWeeks();
    this.workedDays = 0;
  }

  generateWeeks() {
  if (this.selectedMonth === null || this.selectedYear === null) return;

  this.weeks = [];

  const firstDate = new Date(this.selectedYear, this.selectedMonth - 1, 1);
  const lastDate = new Date(this.selectedYear, this.selectedMonth, 0);

  let current = new Date(firstDate);
  let weekNumber = 1;

  // Move current to Monday
  const day = current.getDay(); // 0=Sun
  const diff = day === 0 ? -6 : 1 - day;
  current.setDate(current.getDate() + diff);

  while (current <= lastDate) {
    const weekStart = new Date(current);
    const weekEnd = new Date(current);
    weekEnd.setDate(weekEnd.getDate() + 6);

    let totalWorkingDays = 0;

    for (let d = 0; d < 7; d++) {
      const temp = new Date(weekStart);
      temp.setDate(temp.getDate() + d);

      if (
        temp.getMonth() === firstDate.getMonth() &&
        temp.getDay() !== 0 &&
        temp.getDay() !== 6
      ) {
        totalWorkingDays++;
      }
    }

    this.weeks.push({
      weekNumber,
      start: new Date(weekStart),
      end: new Date(weekEnd),
      totalWorkingDays,
      selectedDays: 0
    });

    weekNumber++;
    current.setDate(current.getDate() + 7);
  }
}


  generateCalendar() {
  if (this.selectedMonth === null || this.selectedYear === null) return;

  this.calendarDays = [];

  const firstDate = new Date(this.selectedYear, this.selectedMonth - 1, 1);
  const totalDays = new Date(this.selectedYear, this.selectedMonth, 0).getDate();

  // JS: 0=Sun → convert to Mon=0
  let startOffset = firstDate.getDay() - 1;
  if (startOffset < 0) startOffset = 6;

  // Empty cells before first day
  for (let i = 0; i < startOffset; i++) {
    this.calendarDays.push({
      date: new Date(),
      day: 0,
      isWeekend: true,
      isSelected: false
    });
  }

  // Actual days
  for (let d = 1; d <= totalDays; d++) {
    const date = new Date(this.selectedYear, this.selectedMonth - 1, d);
    const dayOfWeek = date.getDay();

    this.calendarDays.push({
      date,
      day: d,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      isSelected: false
    });
  }
}



  toggleDay(day: CalendarDay) {
    if (day.isWeekend) return;

    day.isSelected = !day.isSelected;
    this.calculateWorkedDays();
  }

  calculateWorkedDays() {
  this.workedDays = 0;

  // reset weekly counts
  this.weeks.forEach(w => (w.selectedDays = 0));

  this.calendarDays.forEach(day => {
    if (day.isSelected && !day.isWeekend) {
      this.workedDays++;

      const week = this.weeks.find(w =>
        day.date >= w.start && day.date <= w.end
      );

      if (week) {
        week.selectedDays++;
      }
    }
  });
}

  isFormValid() {
    return (
      this.selectedMonth !== null &&
      this.selectedYear !== null &&
      this.workedDays > 0
    );
  }

  submit() {
    if (this.selectedMonth === null || this.selectedYear === null) return;

    const selectedDates = this.calendarDays
      .filter(d => d.isSelected)
      .map(d => d.date.toISOString().split('T')[0]);

    // ✅ BACKEND-COMPATIBLE PAYLOAD
    const payload = {
      month: this.selectedMonth,
      year: this.selectedYear,
      totalDays: this.daysInMonth,
      totalWorkingDays: this.weekdaysInMonth,
      workedDays: this.workedDays,
      selectedDates
    };

    this.attendanceService
      .submitAttendance(this.user.employeeId, payload)
      .subscribe({
        next: () => alert('Attendance submitted successfully'),
        error: () => alert('Submit failed')
      });
  }

  logout() {
    localStorage.removeItem('loggedInUser');
    window.location.href = '/login';
  }

  calculateWeekdays(year: number, month: number): number {
    let count = 0;
    const totalDays = new Date(year, month, 0).getDate();

    for (let d = 1; d <= totalDays; d++) {
      const day = new Date(year, month - 1, d).getDay();
      if (day !== 0 && day !== 6) count++;
    }
    return count;
  }
}
