import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { PrismaTx } from "./prisma";
import { computeFinancialStatements } from "./ledger";

export const GENESIS_FISCAL_SEAL = "GENESIS_KASA_FISCAL_SEAL_V1";
export const FISCAL_SEAL_STANDARD = "KASA-FISCAL-SEAL-SHA256-V1";

export interface FiscalChainLineInput {
  accountCode: string;
  debitMinor: number;
  creditMinor: number;
}

export interface FiscalChainEntryInput {
  entryNumber: number;
  date?: Date | string;
  memo: string;
  sourceType: string;
  sourceId?: string | null;
  lines: FiscalChainLineInput[];
  expectedHash?: string;
}

export interface SealedFiscalEntry {
  entryNumber: number;
  date: string;
  memo: string;
  sourceType: string;
  sourceId: string | null;
  debitTotal: number;
  creditTotal: number;
  isBalanced: boolean;
  canonicalLines: string;
  prevHash: string;
  hash: string;
}

export interface FiscalChainVerificationResult {
  chainHeadHash: string;
  genesisSeed: string;
  entryCount: number;
  verifiedEntries: number;
  everyEntryBalanced: boolean;
  sequenceContiguous: boolean;
  tamperFree: boolean;
  totalDebitVolumeMinor: number;
  totalCreditVolumeMinor: number;
  violations: string[];
  sealedEntries: SealedFiscalEntry[];
}

export interface FiscalAuditCertificate {
  standard: string;
  genesisSeed: string;
  generatedAt: string;
  workspace: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    taxLabel: string;
    taxId: string | null;
  };
  cryptographicSeal: {
    algorithm: "SHA-256";
    chainHeadHash: string;
    entryCount: number;
    verifiedEntries: number;
    tamperFree: boolean;
    manifestDigest: string;
  };
  accountingInvariants: {
    everyEntryBalanced: boolean;
    sequenceContiguous: boolean;
    trialBalanceEqual: boolean;
    trialBalanceDebitMinor: number;
    trialBalanceCreditMinor: number;
    balanceSheetEqual: boolean;
    totalAssetsMinor: number;
    totalLiabilitiesAndEquityMinor: number;
    netIncomeMinor: number;
  };
  chainEntries: SealedFiscalEntry[];
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

/**
 * Deterministic canonical formatter for journal entry lines.
 * Sorts lines by (accountCode asc, debitMinor asc, creditMinor asc)
 * and formats as `${accountCode}:${debitMinor}:${creditMinor}` joined by commas.
 */
export function formatCanonicalLines(lines: FiscalChainLineInput[]): string {
  const normalized = lines.map((line) => ({
    accountCode: String(line.accountCode).trim(),
    debitMinor: Math.round(line.debitMinor),
    creditMinor: Math.round(line.creditMinor),
  }));

  normalized.sort((a, b) => {
    const codeCmp = a.accountCode.localeCompare(b.accountCode);
    if (codeCmp !== 0) return codeCmp;
    if (a.debitMinor !== b.debitMinor) return a.debitMinor - b.debitMinor;
    return a.creditMinor - b.creditMinor;
  });

  return normalized
    .map((l) => `${l.accountCode}:${l.debitMinor}:${l.creditMinor}`)
    .join(",");
}

/**
 * Compute deterministic SHA-256 hash link for a single JournalEntry:
 * sha256(`${prevHash}|${entryNumber}|${sourceType}|${sourceId ?? ""}|${canonicalLines}`)
 */
export function computeJournalEntryHash(params: {
  prevHash: string;
  entryNumber: number;
  sourceType: string;
  sourceId?: string | null;
  lines: FiscalChainLineInput[];
}): {
  hash: string;
  canonicalLines: string;
  preimage: string;
} {
  const canonicalLines = formatCanonicalLines(params.lines);
  const preimage = `${params.prevHash}|${params.entryNumber}|${params.sourceType}|${params.sourceId ?? ""}|${canonicalLines}`;
  return {
    hash: sha256Hex(preimage),
    canonicalLines,
    preimage,
  };
}

/**
 * Build and cryptographically verify a workspace's sequential JournalEntry hash chain.
 * Detects:
 * - Sequence deletion / gap / out-of-order tampering (`entryNumber` must be 1..N)
 * - Double-entry imbalance or negative/zero journal line tampering (`Dr !== Cr`)
 * - Historical seal mismatch when `expectedHash` is supplied on entries
 */
export function buildFiscalHashChain(
  entries: FiscalChainEntryInput[]
): FiscalChainVerificationResult {
  const sorted = [...entries].sort((a, b) => a.entryNumber - b.entryNumber);
  const violations: string[] = [];
  const sealedEntries: SealedFiscalEntry[] = [];

  let prevHash = GENESIS_FISCAL_SEAL;
  let verifiedEntries = 0;
  let everyEntryBalanced = true;
  let sequenceContiguous = true;
  let totalDebitVolumeMinor = 0;
  let totalCreditVolumeMinor = 0;

  for (let idx = 0; idx < sorted.length; idx++) {
    const entry = sorted[idx];
    const expectedEntryNumber = idx + 1;
    let entryValid = true;

    if (entry.entryNumber !== expectedEntryNumber) {
      sequenceContiguous = false;
      entryValid = false;
      violations.push(
        `Sequence discontinuity at position ${expectedEntryNumber}: found entry #${entry.entryNumber}.`
      );
    }

    let debitTotal = 0;
    let creditTotal = 0;
    let hasNegativeOrInvalidLine = false;

    for (const line of entry.lines) {
      if (
        !Number.isInteger(line.debitMinor) ||
        !Number.isInteger(line.creditMinor) ||
        line.debitMinor < 0 ||
        line.creditMinor < 0 ||
        (line.debitMinor > 0 && line.creditMinor > 0)
      ) {
        hasNegativeOrInvalidLine = true;
      }
      debitTotal += Math.round(line.debitMinor);
      creditTotal += Math.round(line.creditMinor);
    }

    totalDebitVolumeMinor += debitTotal;
    totalCreditVolumeMinor += creditTotal;

    const isBalanced =
      !hasNegativeOrInvalidLine &&
      entry.lines.length >= 2 &&
      debitTotal > 0 &&
      debitTotal === creditTotal;

    if (!isBalanced) {
      everyEntryBalanced = false;
      entryValid = false;
      violations.push(
        `Entry #${entry.entryNumber} violated double-entry invariant (Dr=${debitTotal}, Cr=${creditTotal}).`
      );
    }

    const { hash, canonicalLines } = computeJournalEntryHash({
      prevHash,
      entryNumber: entry.entryNumber,
      sourceType: entry.sourceType,
      sourceId: entry.sourceId ?? null,
      lines: entry.lines,
    });

    if (entry.expectedHash && entry.expectedHash !== hash) {
      entryValid = false;
      violations.push(
        `Cryptographic hash mismatch at entry #${entry.entryNumber}: expected ${entry.expectedHash}, computed ${hash}.`
      );
    }

    if (entryValid) {
      verifiedEntries += 1;
    }

    const isoDate =
      entry.date instanceof Date
        ? entry.date.toISOString()
        : typeof entry.date === "string"
          ? entry.date
          : new Date(0).toISOString();

    sealedEntries.push({
      entryNumber: entry.entryNumber,
      date: isoDate,
      memo: entry.memo,
      sourceType: entry.sourceType,
      sourceId: entry.sourceId ?? null,
      debitTotal,
      creditTotal,
      isBalanced,
      canonicalLines,
      prevHash,
      hash,
    });

    prevHash = hash;
  }

  const chainHeadHash =
    sealedEntries.length > 0
      ? sealedEntries[sealedEntries.length - 1].hash
      : sha256Hex(GENESIS_FISCAL_SEAL);

  const tamperFree =
    violations.length === 0 &&
    everyEntryBalanced &&
    sequenceContiguous &&
    verifiedEntries === sorted.length;

  return {
    chainHeadHash,
    genesisSeed: GENESIS_FISCAL_SEAL,
    entryCount: sorted.length,
    verifiedEntries,
    everyEntryBalanced,
    sequenceContiguous,
    tamperFree,
    totalDebitVolumeMinor,
    totalCreditVolumeMinor,
    violations,
    sealedEntries,
  };
}

/**
 * Re-verify an array of entries against a previously anchored `expectedChainHeadHash`.
 * Any single-bit mutation in amounts, account codes, ordering, or deleted rows
 * produces a completely different avalanche SHA-256 head hash and fails verification.
 */
export function verifyChainAgainstAnchor(
  entries: FiscalChainEntryInput[],
  expectedChainHeadHash: string
): {
  valid: boolean;
  computedHeadHash: string;
  expectedHeadHash: string;
  violations: string[];
} {
  const result = buildFiscalHashChain(entries);
  const headMatches = result.chainHeadHash === expectedChainHeadHash;
  const violations = [...result.violations];

  if (!headMatches) {
    violations.push(
      `Chain head hash mismatch against anchor: expected ${expectedChainHeadHash}, computed ${result.chainHeadHash}.`
    );
  }

  return {
    valid: result.tamperFree && headMatches,
    computedHeadHash: result.chainHeadHash,
    expectedHeadHash: expectedChainHeadHash,
    violations,
  };
}

function computeCertificateDigest(
  certWithoutDigest: Omit<FiscalAuditCertificate, "cryptographicSeal"> & {
    cryptographicSeal: Omit<
      FiscalAuditCertificate["cryptographicSeal"],
      "manifestDigest"
    >;
  }
): string {
  const canonicalPayload = JSON.stringify({
    standard: certWithoutDigest.standard,
    genesisSeed: certWithoutDigest.genesisSeed,
    generatedAt: certWithoutDigest.generatedAt,
    workspaceId: certWithoutDigest.workspace.id,
    chainHeadHash: certWithoutDigest.cryptographicSeal.chainHeadHash,
    entryCount: certWithoutDigest.cryptographicSeal.entryCount,
    verifiedEntries: certWithoutDigest.cryptographicSeal.verifiedEntries,
    tamperFree: certWithoutDigest.cryptographicSeal.tamperFree,
    invariants: certWithoutDigest.accountingInvariants,
    hashes: certWithoutDigest.chainEntries.map((e) => `${e.entryNumber}:${e.hash}`),
  });
  return sha256Hex(canonicalPayload);
}

/**
 * Verify a previously exported FiscalAuditCertificate JSON manifest for offline audit tamper-evidence.
 */
export function verifyAuditCertificate(certificate: FiscalAuditCertificate): {
  valid: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];

  const entriesForRecalc: FiscalChainEntryInput[] = certificate.chainEntries.map(
    (entry) => ({
      entryNumber: entry.entryNumber,
      date: entry.date,
      memo: entry.memo,
      sourceType: entry.sourceType,
      sourceId: entry.sourceId,
      expectedHash: entry.hash,
      lines: entry.canonicalLines
        ? entry.canonicalLines.split(",").map((token) => {
            const [accountCode, dr, cr] = token.split(":");
            return {
              accountCode,
              debitMinor: Number(dr),
              creditMinor: Number(cr),
            };
          })
        : [],
    })
  );

  const chainCheck = verifyChainAgainstAnchor(
    entriesForRecalc,
    certificate.cryptographicSeal.chainHeadHash
  );

  if (!chainCheck.valid) {
    reasons.push(...chainCheck.violations);
  }

  const expectedDigest = computeCertificateDigest({
    standard: certificate.standard,
    genesisSeed: certificate.genesisSeed,
    generatedAt: certificate.generatedAt,
    workspace: certificate.workspace,
    cryptographicSeal: {
      algorithm: certificate.cryptographicSeal.algorithm,
      chainHeadHash: certificate.cryptographicSeal.chainHeadHash,
      entryCount: certificate.cryptographicSeal.entryCount,
      verifiedEntries: certificate.cryptographicSeal.verifiedEntries,
      tamperFree: certificate.cryptographicSeal.tamperFree,
    },
    accountingInvariants: certificate.accountingInvariants,
    chainEntries: certificate.chainEntries,
  });

  if (expectedDigest !== certificate.cryptographicSeal.manifestDigest) {
    reasons.push(
      `Certificate manifestDigest mismatch: expected ${expectedDigest}, found ${certificate.cryptographicSeal.manifestDigest}.`
    );
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

/**
 * Run full mathematical + cryptographic fiscal verification on a live SQLite workspace.
 */
export async function verifyWorkspaceFiscalIntegrity(
  db: PrismaClient | PrismaTx,
  workspaceId: string
) {
  const workspace = await db.workspace.findUniqueOrThrow({
    where: { id: workspaceId },
  });

  const rawEntries = await db.journalEntry.findMany({
    where: { workspaceId },
    orderBy: { entryNumber: "asc" },
    include: {
      lines: {
        include: {
          account: {
            select: { code: true },
          },
        },
      },
    },
  });

  const chainInputs: FiscalChainEntryInput[] = rawEntries.map((entry) => ({
    entryNumber: entry.entryNumber,
    date: entry.date,
    memo: entry.memo,
    sourceType: entry.sourceType,
    sourceId: entry.sourceId,
    lines: entry.lines.map((line) => ({
      accountCode: line.account.code,
      debitMinor: line.debitMinor,
      creditMinor: line.creditMinor,
    })),
  }));

  const chain = buildFiscalHashChain(chainInputs);
  const statements = await computeFinancialStatements(db, workspaceId);

  const trialBalanceEqual = statements.trialBalance.isBalanced;
  const balanceSheetEqual = statements.balanceSheet.isBalanced;
  const tamperFree =
    chain.tamperFree && trialBalanceEqual && balanceSheetEqual;
  const generatedAt = new Date().toISOString();

  const partialCert = {
    standard: FISCAL_SEAL_STANDARD,
    genesisSeed: GENESIS_FISCAL_SEAL,
    generatedAt,
    workspace: {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      currency: workspace.defaultCurrency,
      taxLabel: workspace.taxLabel,
      taxId: workspace.taxId ?? null,
    },
    cryptographicSeal: {
      algorithm: "SHA-256" as const,
      chainHeadHash: chain.chainHeadHash,
      entryCount: chain.entryCount,
      verifiedEntries: chain.verifiedEntries,
      tamperFree,
    },
    accountingInvariants: {
      everyEntryBalanced: chain.everyEntryBalanced,
      sequenceContiguous: chain.sequenceContiguous,
      trialBalanceEqual,
      trialBalanceDebitMinor: statements.trialBalance.totalDebitMinor,
      trialBalanceCreditMinor: statements.trialBalance.totalCreditMinor,
      balanceSheetEqual,
      totalAssetsMinor: statements.balanceSheet.totalAssetsMinor,
      totalLiabilitiesAndEquityMinor:
        statements.balanceSheet.totalLiabilitiesAndEquityMinor,
      netIncomeMinor: statements.profitAndLoss.netIncomeMinor,
    },
    chainEntries: chain.sealedEntries,
  };

  const manifestDigest = computeCertificateDigest(partialCert);

  const auditCertificate: FiscalAuditCertificate = {
    ...partialCert,
    cryptographicSeal: {
      ...partialCert.cryptographicSeal,
      manifestDigest,
    },
  };

  const entriesPreview = chain.sealedEntries.map((entry) => ({
    entryNumber: entry.entryNumber,
    memo: entry.memo,
    sourceType: entry.sourceType,
    date: entry.date,
    debitTotal: entry.debitTotal,
    creditTotal: entry.creditTotal,
    hash: entry.hash,
    prevHash: entry.prevHash,
  }));

  return {
    ok: tamperFree,
    tamperFree,
    chainHeadHash: chain.chainHeadHash,
    entryCount: chain.entryCount,
    verifiedEntries: chain.verifiedEntries,
    everyEntryBalanced: chain.everyEntryBalanced,
    trialBalanceEqual,
    balanceSheetEqual,
    totalVolumeMinor: statements.trialBalance.totalDebitMinor,
    generatedAt,
    violations: chain.violations,
    entriesPreview,
    auditCertificate,
  };
}
