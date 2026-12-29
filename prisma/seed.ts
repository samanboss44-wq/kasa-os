import { prisma } from "../src/lib/prisma";
import { computeFinancialStatements } from "../src/lib/ledger";
import { verifyWorkspaceFiscalIntegrity } from "../src/lib/crypto-seal";
import { seedStudioKasaDemoData } from "../src/lib/demo-guard";

async function main() {
  console.log("🌱 Seeding KasaOS v1.0 — Studio Kasa (Global Concept Store)...");

  // Clean existing Studio Kasa workspace if re-seeding
  await prisma.workspace.deleteMany({
    where: { slug: "studio-kasa" },
  });

  const workspace = await prisma.workspace.create({
    data: {
      name: "Studio Kasa — Global Concept Store",
      slug: "studio-kasa",
      defaultCurrency: "USD",
      defaultLocale: "en",
      taxLabel: "VAT",
      taxId: "GB-948-2201-77",
      address: "42 Mercer Street, SoHo, New York, NY 10013",
      phone: "+1 (212) 555-0194",
      email: "hello@studiokasa.io",
      accentColor: "#10b981",
      invoiceTheme: "EDITORIAL",
      loyaltyRate: 5,
      nextDocNumber: 1005,
      licenseTier: "COMMUNITY",
      lastDemoResetAt: new Date(),
    },
  });

  await seedStudioKasaDemoData(prisma, workspace.id);

  const [statements, integrity, userCount, partnerCount, outflowCount] =
    await Promise.all([
      computeFinancialStatements(prisma, workspace.id),
      verifyWorkspaceFiscalIntegrity(prisma, workspace.id),
      prisma.user.count({ where: { workspaceId: workspace.id } }),
      prisma.partner.count({ where: { workspaceId: workspace.id } }),
      prisma.outflow.count({ where: { workspaceId: workspace.id } }),
    ]);

  console.log(
    `✅ Seeded "${workspace.name}" — Users=${userCount}, Partners=${partnerCount}, Outflows=${outflowCount}, Trial Balance: Dr ${statements.trialBalance.totalDebitMinor} === Cr ${statements.trialBalance.totalCreditMinor} (balanced=${statements.trialBalance.isBalanced}), Balance Sheet Assets=${statements.balanceSheet.totalAssetsMinor} === L+E=${statements.balanceSheet.totalLiabilitiesAndEquityMinor} (balanced=${statements.balanceSheet.isBalanced}), Fiscal Seal=${integrity.chainHeadHash.slice(0, 12)} (tamperFree=${integrity.tamperFree})`
  );
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
