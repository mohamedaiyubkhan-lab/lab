
import React, { useEffect, useMemo, useState } from "react";

import {
  Users,
  TestTube,
  FileText,
  ArrowUpRight,
  CalendarDays,
  Search,
  CreditCard,
  CheckCircle,
  Clock,
  Filter,
  RotateCcw,
} from "lucide-react";

import "./Dashboard.css";
import StatCard from "../components/dashboard/StatCard";
import RecentActivity from "../components/dashboard/RecentActivity";

const MEDICAL_RECORD_KEY = "doctorMedicalRecords";
const BILLING_KEY = "hospitalBillingData";

const LAB_ALLOWED_TESTS = [
  "CBC",
  "Complete Blood Count (CBC)",
  "Blood Sugar",
  "Lipid Profile",
  "Thyroid Function Test",
  "Liver Function Test",
  "Kidney Function Test",
  "Urine Test",
  "Hemoglobin",
];

/* -------------------- DATE HELPERS -------------------- */

function getTodayString() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function toDateOnly(value) {
  if (!value) return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;

    return new Date(
      value.getFullYear(),
      value.getMonth(),
      value.getDate()
    );
  }

  const text = String(value).trim();

  if (!text) return null;

  // YYYY-MM-DD or ISO date/time.
  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);

    const date = new Date(year, month - 1, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  // DD/MM/YYYY, DD-MM-YYYY or DD.MM.YYYY.
  const localMatch = text.match(
    /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/
  );

  if (localMatch) {
    const day = Number(localMatch[1]);
    const month = Number(localMatch[2]);
    const year = Number(localMatch[3]);

    const date = new Date(year, month - 1, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date;
  }

  const parsed = new Date(text);

  if (Number.isNaN(parsed.getTime())) return null;

  return new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
}

function isWithinRange(value, startDate, endDate) {
  const date = toDateOnly(value);

  if (!date) return false;

  if (startDate && date < startDate) return false;
  if (endDate && date > endDate) return false;

  return true;
}

function isSameDay(first, second) {
  const firstDate = toDateOnly(first);
  const secondDate = toDateOnly(second);

  return (
    firstDate &&
    secondDate &&
    firstDate.getTime() === secondDate.getTime()
  );
}

/* -------------------- STORAGE HELPERS -------------------- */

function readStorage(key) {
  try {
    const saved = localStorage.getItem(key);
    const parsed = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Unable to load storage:", key, error);
    return [];
  }
}

function getRecords() {
  return readStorage(MEDICAL_RECORD_KEY);
}

function getBillingRecords() {
  return readStorage(BILLING_KEY);
}

/* -------------------- LAB TEST HELPERS -------------------- */

function getLabTests(value) {
  let tests = [];

  if (Array.isArray(value)) {
    tests = value;
  } else if (typeof value === "string" && value.trim()) {
    tests = value.split(",");
  }

  return tests
    .map((item) => {
      if (typeof item === "string") {
        return item.trim();
      }

      if (item && typeof item === "object") {
        return String(
          item.testName ||
          item.name ||
          item.test ||
          ""
        ).trim();
      }

      return "";
    })
    .filter((test) => LAB_ALLOWED_TESTS.includes(test));
}

/* -------------------- RECORD DATE HELPERS -------------------- */

function getRecordDate(record) {
  return (
    record.createdAt ||
    record.recordDate ||
    record.date ||
    record.appointmentDate ||
    record.createdDate ||
    null
  );
}

function getBillDate(bill) {
  return (
    bill.billDate ||
    bill.invoiceDate ||
    bill.createdAt ||
    bill.createdDate ||
    bill.paymentDate ||
    bill.date ||
    null
  );
}

/* -------------------- FORMAT HELPERS -------------------- */

function formatAmount(value) {
  const amount = Number(value) || 0;

  return amount.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  });
}

function formatDate(value) {
  const date = toDateOnly(value);

  if (!date) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/* -------------------- BILLING HELPERS -------------------- */

// Identify Laboratory bills only.
function isLabBill(bill) {
  const department = String(
    bill.department ||
    bill.departmentName ||
    bill.serviceDepartment ||
    ""
  )
    .trim()
    .toLowerCase();

  return (
    department === "laboratory" ||
    department === "lab" ||
    department.includes("laboratory")
  );
}

// Normalize Billing module invoice data.
function normalizeLabBill(bill, index) {
  const billAmount = Math.max(
    0,
    Number(
      bill.totalAmount ??
      bill.amount ??
      bill.billAmount ??
      bill.grandTotal ??
      bill.netAmount ??
      bill.total ??
      0
    ) || 0
  );

  const rawPaidAmount = Number(bill.paidAmount);

  const savedStatus = String(
    bill.paymentStatus ||
    bill.paymentStatusText ||
    bill.status ||
    ""
  )
    .trim()
    .toLowerCase();

  let paidAmount;

  if (Number.isFinite(rawPaidAmount) && bill.paidAmount !== "") {
    paidAmount = rawPaidAmount;
  } else if (
    savedStatus === "paid" ||
    savedStatus === "completed"
  ) {
    paidAmount = billAmount;
  } else {
    paidAmount = 0;
  }

  paidAmount = Math.min(
    billAmount,
    Math.max(0, paidAmount)
  );

  const balance = Math.max(
    0,
    Number(
      bill.pendingAmount !== undefined &&
        bill.pendingAmount !== null &&
        bill.pendingAmount !== ""
        ? bill.pendingAmount
        : billAmount - paidAmount
    ) || 0
  );

  const isPaid =
    billAmount > 0 &&
    paidAmount >= billAmount;

  return {
    id:
      bill.id ||
      bill.billNumber ||
      bill.invoiceNumber ||
      `LAB-BILL-${index}`,

    patientName:
      bill.patientName ||
      bill.name ||
      bill.patientDetails?.name ||
      "—",

    patientId:
      bill.patientId ||
      bill.patientID ||
      bill.patient_id ||
      bill.patientDetails?.patientId ||
      "—",

    testName:
      bill.serviceName ||
      bill.testName ||
      bill.test ||
      bill.description ||
      "Laboratory Test",

    billAmount,
    paidAmount,
    balance,

    billDate: getBillDate(bill),

    paymentStatus: isPaid ? "Paid" : "Unpaid",
  };
}

/* -------------------- DASHBOARD -------------------- */

function Dashboard() {
  const today = getTodayString();

  const [records, setRecords] = useState(getRecords);
  const [billingRecords, setBillingRecords] = useState(
    getBillingRecords
  );

  const [patientSearch, setPatientSearch] = useState("");

  // Default date range: Today.
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);

  /* -------------------- REFRESH DASHBOARD -------------------- */

  useEffect(() => {
    const updateDashboard = () => {
      setRecords(getRecords());
      setBillingRecords(getBillingRecords());
    };

    updateDashboard();

    const events = [
      "storage",
      "doctor-data-updated",
      "hospital-data-updated",
      "billing-data-updated",
      "appointments-updated",
      "lab-results-updated",
      "lab-data-updated",
      "focus",
    ];

    events.forEach((event) => {
      window.addEventListener(event, updateDashboard);
    });

    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, updateDashboard);
      });
    };
  }, []);

  /* -------------------- DATE RANGE -------------------- */

  const dateRange = useMemo(() => {
    return {
      start: startDate ? toDateOnly(startDate) : null,
      end: endDate ? toDateOnly(endDate) : null,
    };
  }, [startDate, endDate]);

  const invalidDateRange =
    Boolean(startDate && endDate && startDate > endDate);

  const resetDateFilter = () => {
    const currentDate = getTodayString();

    setStartDate(currentDate);
    setEndDate(currentDate);
    setPatientSearch("");
  };

  /* -------------------- FILTER MEDICAL RECORDS -------------------- */

  const filteredRecords = useMemo(() => {
    if (invalidDateRange) return [];

    return records.filter((record) =>
      isWithinRange(
        getRecordDate(record),
        dateRange.start,
        dateRange.end
      )
    );
  }, [records, dateRange, invalidDateRange]);

  /* -------------------- MEDICAL STATISTICS -------------------- */

  const totalRecords = filteredRecords.length;

  const totalPatients = new Set(
    filteredRecords
      .map((record) =>
        String(
          record.patientId ||
          record.patientID ||
          record.patientName ||
          record.name ||
          ""
        )
          .trim()
          .toLowerCase()
      )
      .filter(Boolean)
  ).size;

  const totalLabRequests = filteredRecords.reduce(
    (total, record) =>
      total + getLabTests(record.labRequests).length,
    0
  );

  const todayRecords = filteredRecords.filter((record) =>
    isSameDay(getRecordDate(record), new Date())
  ).length;

  const todayPercentage = totalRecords
    ? Math.round((todayRecords / totalRecords) * 100)
    : 0;

  /* -------------------- LAB BILLING DATA -------------------- */

  const labPaymentRecords = useMemo(() => {
    return billingRecords
      .filter(isLabBill)
      .map((bill, index) => normalizeLabBill(bill, index));
  }, [billingRecords]);

  /* -------------------- FILTER BILLING BY DATE -------------------- */

  const filteredLabPaymentRecords = useMemo(() => {
    if (invalidDateRange) return [];

    return labPaymentRecords.filter((bill) =>
      isWithinRange(
        bill.billDate,
        dateRange.start,
        dateRange.end
      )
    );
  }, [
    labPaymentRecords,
    dateRange,
    invalidDateRange,
  ]);

  /* -------------------- PAYMENT STATISTICS -------------------- */

  const paidRequests = filteredLabPaymentRecords.filter(
    (bill) => bill.paymentStatus === "Paid"
  ).length;

  const unpaidRequests = filteredLabPaymentRecords.filter(
    (bill) => bill.paymentStatus === "Unpaid"
  ).length;

  const totalBillAmount = filteredLabPaymentRecords.reduce(
    (total, bill) => total + bill.billAmount,
    0
  );

  const totalPaidAmount = filteredLabPaymentRecords.reduce(
    (total, bill) => total + bill.paidAmount,
    0
  );

  const totalBalance = filteredLabPaymentRecords.reduce(
    (total, bill) => total + bill.balance,
    0
  );

  /* -------------------- PATIENT ID SEARCH -------------------- */

  const filteredPaymentRecords = useMemo(() => {
    const searchValue = patientSearch.trim().toLowerCase();

    if (!searchValue) {
      return filteredLabPaymentRecords;
    }

    return filteredLabPaymentRecords.filter((bill) =>
      String(bill.patientId)
        .toLowerCase()
        .includes(searchValue)
    );
  }, [filteredLabPaymentRecords, patientSearch]);

  /* -------------------- RECENT ACTIVITY -------------------- */

  const labActivityRecords = useMemo(
    () =>
      filteredRecords.map((record) => {
        const {
          radiologyRequests,
          radiologyRequest,
          radiologyTests,
          scanRequests,
          ...labRecord
        } = record;

        return {
          ...labRecord,
          labRequests: getLabTests(record.labRequests),
        };
      }),
    [filteredRecords]
  );

  /* -------------------- DATE DISPLAY -------------------- */

  const dateSummary = useMemo(() => {
    if (startDate && endDate) {
      if (startDate === endDate) {
        return `Showing data for ${formatDate(startDate)}`;
      }

      return `Showing data from ${formatDate(startDate)} to ${formatDate(endDate)}`;
    }

    if (startDate) {
      return `Showing data from ${formatDate(startDate)} onwards`;
    }

    if (endDate) {
      return `Showing data up to ${formatDate(endDate)}`;
    }

    return "Showing all available records and billing data";
  }, [startDate, endDate]);

  /* -------------------- UI -------------------- */

  return (
    <div className="dashboard-page">

      {/* PAGE HEADER */}

      <div className="page-title-row">
        <div>
          <h1>Dashboard Overview</h1>
          <p>
            Monitor your laboratory activities and performance.
          </p>
        </div>

        <div className="today-date">
          <CalendarDays size={17} />
          {new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </div>
      </div>

      {/* DATE FILTER */}

      <div className="lab-date-filter-card">
        <div className="lab-date-filter-title">
          <div className="lab-date-filter-icon">
            <Filter size={19} />
          </div>

          <div>
            <h3>Date Filter</h3>
            <p>
              Filter laboratory records and billing data by date.
            </p>
          </div>
        </div>

        <div className="lab-date-filter-controls">

          <div className="lab-date-input">
            <label htmlFor="labStartDate">
              From Date
            </label>

            <input
              id="labStartDate"
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) =>
                setStartDate(event.target.value)
              }
            />
          </div>

          <div className="lab-date-input">
            <label htmlFor="labEndDate">
              To Date
            </label>

            <input
              id="labEndDate"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) =>
                setEndDate(event.target.value)
              }
            />
          </div>

          <button
            type="button"
            className="lab-date-reset"
            onClick={resetDateFilter}
          >
            <RotateCcw size={16} />
            Today
          </button>

        </div>

        {invalidDateRange && (
          <p className="lab-date-error">
            Please select a valid date range. The From Date
            must not be later than the To Date.
          </p>
        )}

        <div className="lab-date-filter-info">
          <CalendarDays size={15} />

          <span>
            {dateSummary}
          </span>
        </div>
      </div>

      {/* WELCOME BANNER */}

      <div className="welcome-banner">
        <div>
          <span>LABORATORY MANAGEMENT</span>

          <h2>Welcome to LabCare Dashboard</h2>

          <p>
            Manage patients, laboratory tests and medical records
            in one place.
          </p>
        </div>

        <div className="banner-icon">
          <TestTube size={65} />
        </div>
      </div>

      {/* LABORATORY STATISTICS */}

      <div className="stats-grid">

        <StatCard
          title="Total Patients"
          value={totalPatients.toLocaleString("en-IN")}
          subtitle="Patients in selected period"
          icon={Users}
          color="stat-purple"
        />

        <StatCard
          title="Medical Records"
          value={totalRecords.toLocaleString("en-IN")}
          subtitle="Records in selected period"
          icon={FileText}
          color="stat-blue"
        />

        <StatCard
          title="Laboratory Requests"
          value={totalLabRequests.toLocaleString("en-IN")}
          subtitle="Tests in selected period"
          icon={TestTube}
          color="stat-orange"
        />

        <StatCard
          title="Paid Requests"
          value={paidRequests.toLocaleString("en-IN")}
          subtitle="Fully paid laboratory bills"
          icon={CheckCircle}
          color="stat-green"
        />

        <StatCard
          title="Unpaid Requests"
          value={unpaidRequests.toLocaleString("en-IN")}
          subtitle="Laboratory bills with balance"
          icon={Clock}
          color="stat-orange"
        />

      </div>

      {/* RECENT ACTIVITIES AND QUICK OVERVIEW */}

      <div className="dashboard-grid">

        <RecentActivity records={labActivityRecords} />

        <div className="quick-card">
          <div className="section-heading">
            <div>
              <h3>Quick Overview</h3>
              <p>Live laboratory request summary</p>
            </div>

            <ArrowUpRight size={20} />
          </div>

          <div className="overview-row">
            <span>Laboratory Requests</span>
            <strong>{totalLabRequests}</strong>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill purple-fill"
              style={{
                width: `${totalLabRequests > 0 ? 100 : 0}%`,
              }}
            />
          </div>

          <div className="overview-row">
            <span>Records Created Today</span>
            <strong>{todayRecords}</strong>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill green-fill"
              style={{
                width: `${todayPercentage}%`,
              }}
            />
          </div>

          <div className="overview-note">
            <FileText size={19} />

            <div>
              <strong>Total Laboratory Tests</strong>

              <p>
                {totalLabRequests} laboratory requests in the
                selected period.
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* LABORATORY PAYMENT STATUS */}

      <div className="lab-payment-section">

        <div className="lab-payment-heading">
          <div>
            <h3>Laboratory Payment Status</h3>

            <p>
              Search patients and view their laboratory payment details.
            </p>
          </div>

          <CreditCard size={21} />
        </div>

        {/* PAYMENT SUMMARY */}

        <div className="lab-payment-summary">

          <div className="lab-payment-summary-card">
            <span>Total Bill Amount</span>
            <strong>{formatAmount(totalBillAmount)}</strong>
          </div>

          <div className="lab-payment-summary-card paid-summary">
            <span>Paid Amount</span>
            <strong>{formatAmount(totalPaidAmount)}</strong>
          </div>

          <div className="lab-payment-summary-card unpaid-summary">
            <span>Outstanding Balance</span>
            <strong>{formatAmount(totalBalance)}</strong>
          </div>

        </div>

        {/* SEARCH TOOLBAR */}

        <div className="lab-payment-toolbar">

          <div className="lab-payment-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Enter Patient ID to search..."
              value={patientSearch}
              onChange={(event) =>
                setPatientSearch(event.target.value)
              }
            />
          </div>

          <div className="lab-payment-count">
            {filteredPaymentRecords.length} result(s)
          </div>

        </div>

        {/* PAYMENT TABLE */}

        <div className="lab-payment-table-wrapper">

          {filteredPaymentRecords.length > 0 ? (

            <table className="lab-payment-table">

              <thead>
                <tr>
                  <th>Patient Name</th>
                  <th>Patient ID</th>
                  <th>Lab Test</th>
                  <th>Bill Date</th>
                  <th>Bill Amount</th>
                  <th>Paid Amount</th>
                  <th>Balance</th>
                  <th>Payment Status</th>
                </tr>
              </thead>

              <tbody>
                {filteredPaymentRecords.map((bill) => (
                  <tr key={bill.id}>

                    <td>{bill.patientName}</td>

                    <td>
                      <strong>{bill.patientId}</strong>
                    </td>

                    <td>{bill.testName}</td>

                    <td>{formatDate(bill.billDate)}</td>

                    <td>{formatAmount(bill.billAmount)}</td>

                    <td>{formatAmount(bill.paidAmount)}</td>

                    <td>{formatAmount(bill.balance)}</td>

                    <td>
                      <span
                        className={`lab-payment-badge ${bill.paymentStatus === "Paid"
                            ? "paid"
                            : "unpaid"
                          }`}
                      >
                        {bill.paymentStatus}
                      </span>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>

          ) : (

            <div className="lab-payment-empty">
              <CreditCard size={35} />

              <h3>No Payment Records Found</h3>

              <p>
                {invalidDateRange
                  ? "Please correct the selected date range."
                  : patientSearch
                    ? "No laboratory payment records match this Patient ID and date range."
                    : "Laboratory billing records will appear here when available."}
              </p>
            </div>

          )}

        </div>

        <div className="lab-payment-footer">
          <span>
            Showing {filteredPaymentRecords.length} of{" "}
            {filteredLabPaymentRecords.length} records
          </span>

          <span>
            Data source: {BILLING_KEY}
          </span>
        </div>

      </div>

    </div>
  );
}

export default Dashboard;
