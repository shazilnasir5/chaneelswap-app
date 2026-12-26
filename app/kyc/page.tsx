"use client";

import Link from "next/link";
import { useState } from "react";
import { countries, formatUsd, siteConfig } from "@/lib/config";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { VerifiedSeal } from "@/components/VerifiedSeal";
import ThemedSelect from "../../components/ThemedSelect";

const idTypes = ["CNIC", "Passport", "Driving licence"];

function statusBadge(status: User["kycStatus"]) {
  switch (status) {
    case "approved":
      return <span className="badge inline-flex items-center gap-1 bg-emerald-100 text-emerald-800"><VerifiedSeal className="h-3.5 w-3.5" /> Verified</span>;
    case "pending":
      return <span className="badge bg-amber-100 text-amber-800">Under review</span>;
    case "rejected":
      return <span className="badge bg-red-100 text-red-800">Rejected</span>;
    default:
      return <span className="badge bg-slate-100 text-slate-700">Not submitted</span>;
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function KycPage() {
  const { user, ready, submitKyc } = useStore();
  const [fullName, setFullName] = useState("");
  const [idType, setIdType] = useState(idTypes[0]);
  const [idNumber, setIdNumber] = useState("");
  const [country, setCountry] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-500">Loading…</div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Please sign in</h1>
          <p className="mt-2 text-sm text-slate-500">
            Sign in to complete identity verification on {siteConfig.name}.
          </p>
          <Link href="/login" className="btn-primary mt-6">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const selectedCountry = country || user.country;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError("Please enter the full name exactly as it appears on your ID.");
      return;
    }
    if (idNumber.trim().length < 4) {
      setError("Please enter your ID number.");
      return;
    }
    setError(null);
    submitKyc({
      fullName: fullName.trim(),
      idType,
      idNumber: idNumber.trim(),
      country: selectedCountry,
    });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Identity verification</h1>
      <p className="mt-2 text-sm text-slate-600">
        Every seller on {siteConfig.name} is identity-verified before their listings go live.
        Verification keeps buyers safe from fake sellers, keeps real sellers safe from fraud, and
        lets our escrow team confirm exactly who is on each side of a deal.
      </p>

      <div className="card mt-8 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Your verification status</h2>
          {statusBadge(user.kycStatus)}
        </div>

        {user.kycStatus === "approved" && (
          <div className="mt-5">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
              <p className="font-semibold">Your identity is verified.</p>
              <p className="mt-1">
                Buyers see a verified badge on your listings, and you can list channels for sale
                right away.
              </p>
            </div>
            {user.kyc && (
              <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Full name</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">{user.kyc.fullName}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">ID type</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">{user.kyc.idType}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Country</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">{user.kyc.country}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submitted</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">{formatDate(user.kyc.submittedAt)}</dd>
                </div>
              </dl>
            )}
            <Link href="/sell" className="btn-primary mt-6">
              List a channel
            </Link>
          </div>
        )}

        {user.kycStatus === "pending" && (
          <div className="mt-5">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
              <p className="font-semibold">Your verification is under review.</p>
              <p className="mt-1">
                Our team is checking the details you submitted. You will get a notification here
                as soon as a decision is made — no further action is needed from you right now.
              </p>
            </div>
            {user.kyc && (
              <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Full name</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">{user.kyc.fullName}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">ID type</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">{user.kyc.idType}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Country</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">{user.kyc.country}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submitted</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">{formatDate(user.kyc.submittedAt)}</dd>
                </div>
              </dl>
            )}
          </div>
        )}

        {(user.kycStatus === "not_submitted" || user.kycStatus === "rejected") && (
          <div className="mt-5">
            {user.kycStatus === "rejected" && (
              <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
                <p className="font-semibold">Your last submission was not approved.</p>
                <p className="mt-1">
                  Please double-check that your name and ID number match your document exactly,
                  then submit again below.
                </p>
              </div>
            )}
            {user.role === "buyer" && (
              <p className="mb-5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                Verification is required for sellers. As a buyer you can skip this step, but you
                are welcome to verify your identity for extra trust in your deals.
              </p>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="fullName" className="label">
                  Full name (as on your ID)
                </label>
                <input
                  id="fullName"
                  type="text"
                  className="input"
                  placeholder="Your full legal name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  autoComplete="name"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="idType" className="label">
                    ID type
                  </label>
                  <ThemedSelect
                    id="idType"
                    className="input"
                    value={idType}
                    onChange={(e) => setIdType(e.target.value)}
                  >
                    {idTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </ThemedSelect>
                </div>
                <div>
                  <label htmlFor="country" className="label">
                    Country
                  </label>
                  <ThemedSelect
                    id="country"
                    className="input"
                    value={selectedCountry}
                    onChange={(e) => setCountry(e.target.value)}
                  >
                    {countries.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </ThemedSelect>
                </div>
              </div>
              <div>
                <label htmlFor="idNumber" className="label">
                  ID number
                </label>
                <input
                  id="idNumber"
                  type="text"
                  className="input"
                  placeholder="The number printed on your ID"
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  required
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <button type="submit" className="btn-primary w-full sm:w-auto">
                Submit for verification
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="card mt-6 p-6">
        <h2 className="font-bold text-slate-900">Why we ask for this</h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-600">
          <li>• Buyers only pay into escrow for channels sold by verified, real people.</li>
          <li>• Verified sellers earn a trust badge that helps their listings sell faster.</li>
          <li>• If anything goes wrong in a deal, our team knows exactly who to contact.</li>
        </ul>
      </div>

      <div className="card mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-slate-900">Balance &amp; withdrawals</h2>
            <p className="mt-1 text-sm text-slate-600">
              Your balance is <span className="font-semibold text-slate-900">{formatUsd(user.balance)}</span>.
              Withdrawals are paid out within 48 hours of approval, and they require approved
              identity verification — {user.kycStatus === "approved" ? "you are all set." : "complete verification above to unlock them."}
            </p>
          </div>
          <Link href="/profile" className="btn-secondary">
            View balance
          </Link>
        </div>
      </div>
    </div>
  );
}
