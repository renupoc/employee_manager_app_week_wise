package com.example.attendance.service;

import com.example.attendance.dto.AttendanceRequest;
import com.example.attendance.dto.WeeklySummaryResponse;
import com.example.attendance.entity.Attendance;
import com.example.attendance.entity.AttendanceDay;
import com.example.attendance.entity.Employee;
import com.example.attendance.repository.AttendanceDayRepository;
import com.example.attendance.repository.AttendanceRepository;
import com.example.attendance.repository.EmployeeRepository;

import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AttendanceService {

    private final AttendanceRepository attendanceRepository;
    private final EmployeeRepository employeeRepository;
    private final AttendanceDayRepository attendanceDayRepository;

    public AttendanceService(
            AttendanceRepository attendanceRepository,
            EmployeeRepository employeeRepository,
            AttendanceDayRepository attendanceDayRepository) {

        this.attendanceRepository = attendanceRepository;
        this.employeeRepository = employeeRepository;
        this.attendanceDayRepository = attendanceDayRepository;
    }

    // ================================
    // Submit attendance (MONTHLY only)
    // ================================
    public void submitAttendance(Long employeeId, AttendanceRequest request) {

        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new RuntimeException("Employee not found"));

        Attendance attendance = new Attendance();
        attendance.setEmployee(employee);
        attendance.setMonth(request.getMonth());
        attendance.setYear(request.getYear());
        attendance.setTotalDays(request.getTotalDays());
        attendance.setTotalWorkingDays(request.getTotalWorkingDays());
        attendance.setWorkedDays(request.getWorkedDays());

        attendanceRepository.save(attendance);
    }

    // ================================
    // Get attendance by employee
    // ================================
    public List<Attendance> getAttendanceByEmployee(Long employeeId) {
        return attendanceRepository.findByEmployeeId(employeeId);
    }

    // ================================
    // Admin - get all attendance
    // ================================
    public List<Attendance> getAllAttendance() {
        return attendanceRepository.findAll();
    }

    // =====================================================
    // ✅ ADMIN – WEEKLY ATTENDANCE (THIS FIXES YOUR ERROR)
    // =====================================================
    public List<WeeklySummaryResponse> getWeeklyAttendance(
            Long employeeId, int month, int year) {

        YearMonth ym = YearMonth.of(year, month);
        LocalDate monthStart = ym.atDay(1);
        LocalDate monthEnd = ym.atEndOfMonth();

        // Fetch daily attendance
        List<AttendanceDay> days =
                attendanceDayRepository.findByEmployeeIdAndDateBetween(
                        employeeId, monthStart, monthEnd
                );

        Set<LocalDate> presentDates = days.stream()
                .filter(d -> "PRESENT".equals(d.getStatus()))
                .map(AttendanceDay::getDate)
                .collect(Collectors.toSet());

        List<WeeklySummaryResponse> result = new ArrayList<>();

        // Align to Monday
        LocalDate cursor = monthStart.with(DayOfWeek.MONDAY);
        int weekNumber = 1;

        while (!cursor.isAfter(monthEnd)) {

            LocalDate weekStart = cursor;
            LocalDate weekEnd = cursor.plusDays(6);

            int totalWorkingDays = 0;
            int workedDays = 0;

            for (int i = 0; i < 7; i++) {
                LocalDate date = weekStart.plusDays(i);

                if (date.isBefore(monthStart) || date.isAfter(monthEnd)) {
                    continue;
                }

                if (date.getDayOfWeek() != DayOfWeek.SATURDAY &&
                    date.getDayOfWeek() != DayOfWeek.SUNDAY) {

                    totalWorkingDays++;

                    if (presentDates.contains(date)) {
                        workedDays++;
                    }
                }
            }

            if (totalWorkingDays > 0) {
                WeeklySummaryResponse w = new WeeklySummaryResponse();
                w.setWeekNumber(weekNumber++);
                w.setStart(weekStart);
                w.setEnd(weekEnd);
                w.setTotalWorkingDays(totalWorkingDays);
                w.setWorkedDays(workedDays);
                w.setAvailability(
                        (workedDays * 100) / totalWorkingDays
                );
                result.add(w);
            }

            cursor = cursor.plusWeeks(1);
        }

        return result;
    }
}
