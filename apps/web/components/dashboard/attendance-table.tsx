"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, Calendar, Download, Search } from "lucide-react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLiveAttendance } from "@/components/providers/live-attendance-provider";

export function AttendanceTable() {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("All departments");
  const [sortAsc, setSortAsc] = useState(false);
  const { attendance, users } = useLiveAttendance();

  const departments = useMemo(
    () => ["All departments", ...Array.from(new Set([...users.map((user) => user.department), ...attendance.map((record) => record.department)])).filter(Boolean)],
    [attendance, users]
  );

  const filtered = useMemo(() => {
    const normalized = query.toLowerCase();
    return attendance
      .filter((record) => {
        const matchesQuery = [record.name, record.externalId, record.department, record.status, record.emotion ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(normalized);
        const matchesDepartment = department === "All departments" || record.department === department;
        return matchesQuery && matchesDepartment;
      })
      .sort((a, b) => {
        const value = `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
        return sortAsc ? value : -value;
      });
  }, [attendance, department, query, sortAsc]);

  function exportCsv() {
    const csv = Papa.unparse(filtered);
    download(new Blob([csv], { type: "text/csv;charset=utf-8" }), "attendance.csv");
  }

  function exportExcel() {
    const worksheet = XLSX.utils.json_to_sheet(filtered);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");
    XLSX.writeFile(workbook, "attendance.xlsx");
  }

  function exportPdf() {
    const pdf = new jsPDF();
    pdf.setFontSize(16);
    pdf.text("Attendly Attendance Report", 14, 18);
    filtered.slice(0, 24).forEach((record, index) => {
      pdf.setFontSize(9);
      pdf.text(
        `${record.name} | ${record.id} | ${record.department} | ${record.date} ${record.time} | ${record.status}`,
        14,
        32 + index * 7
      );
    });
    pdf.save("attendance.pdf");
  }

  return (
    <Card>
      <CardHeader className="flex-col gap-4 lg:flex-row lg:items-center">
        <div>
          <CardTitle>Attendance records</CardTitle>
          <CardDescription>Search, filter, sort, and export recognized attendance</CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportExcel}>
            <Download className="h-4 w-4" />
            Excel
          </Button>
          <Button variant="outline" size="sm" onClick={exportPdf}>
            <Download className="h-4 w-4" />
            PDF
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_190px_190px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, ID, status" className="pl-9" />
          </div>
          <select
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            className="focus-ring h-10 rounded-md border bg-background/70 px-3 text-sm"
          >
            {departments.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <Button variant="outline" className="justify-start">
            <Calendar className="h-4 w-4" />
            May 1 - May 29
          </Button>
          <Button variant="outline" size="icon" onClick={() => setSortAsc((value) => !value)} title="Sort by time">
            <ArrowUpDown className="h-4 w-4" />
          </Button>
        </div>

        <div className="overflow-hidden rounded-lg border">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Emotion</th>
                  <th className="px-4 py-3 text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((record) => (
                  <tr key={record.id} className="bg-card/30">
                    <td className="px-4 py-3 font-medium">{record.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{record.externalId}</td>
                    <td className="px-4 py-3">{record.department}</td>
                    <td className="px-4 py-3 text-muted-foreground">{record.date}</td>
                    <td className="px-4 py-3">{record.time}</td>
                    <td className="px-4 py-3">
                      <Badge tone={record.status === "Late" ? "warning" : "success"}>{record.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{record.emotion ?? "Not scanned"}</td>
                    <td className="px-4 py-3 text-right">{Math.round(record.confidence * 100)}%</td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr className="bg-card/30">
                    <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                      No live attendance yet. Register a user, capture 3 samples, then run recognition.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
