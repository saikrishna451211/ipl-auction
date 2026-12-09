import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatMoneyCr, roleLabel, type RoomSnapshot } from '../types/auction';

export function exportAuctionPdfReport(snapshot: RoomSnapshot) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { room, franchises, retentions, soldLots, unsoldLots } = snapshot;

  // Header Banner
  doc.setFillColor(6, 13, 30);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(212, 175, 55);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(`IPL ${room.season_year} ${room.auction_type} AUCTION REPORT`, 14, 14);
  doc.setTextColor(220, 226, 238);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${room.title}  |  Room Code: ${room.room_code}  |  Rules: ${room.rules_mode}`, 14, 22);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);

  // Franchise Summary Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Franchise Purse & Squad Summary', 14, 42);

  autoTable(doc, {
    startY: 46,
    head: [['Franchise', 'Squad', 'Overseas', 'Retention Spend', 'Auction Spend', 'Remaining Purse', 'RTM Left']],
    body: franchises.map((f) => [
      `${f.franchise_code} - ${f.name}`,
      `${f.squad_count}/${room.config.maxSquadSize}`,
      `${f.overseas_count}/${room.config.maxOverseas}`,
      formatMoneyCr(f.retention_spent_cr),
      formatMoneyCr(f.auction_spent_cr),
      formatMoneyCr(f.remaining_purse_cr),
      String(f.rtm_cards_remaining),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [10, 20, 43], textColor: [212, 175, 55] },
  });

  // Top Auction Buys
  const topBuys = [...soldLots].sort((a, b) => b.final_price_cr - a.final_price_cr).slice(0, 20);
  const afterTableY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('2. Top Auction Signings', 14, afterTableY);

  autoTable(doc, {
    startY: afterTableY + 4,
    head: [['Player', 'Role', 'Country', 'Base Price', 'Final Price', 'Team', 'Method']],
    body: topBuys.map((s) => [
      s.name,
      roleLabel(s.playing_role),
      s.nationality,
      formatMoneyCr(s.base_price_cr),
      formatMoneyCr(s.final_price_cr),
      s.winning_franchise_code,
      s.acquisition_method,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [10, 20, 43], textColor: [212, 175, 55] },
  });

  // Page 2: Team-wise Final Squads
  doc.addPage();
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('3. Complete Team-Wise Squads (Retained & Bought)', 14, 16);

  let y = 22;
  for (const f of franchises) {
    const teamRetained = retentions.filter((r) => r.franchise_code === f.franchise_code);
    const teamBought = soldLots.filter((s) => s.winning_franchise_code === f.franchise_code);
    const rows = [
      ...teamRetained.map((r) => [r.name, roleLabel(r.playing_role), r.nationality, 'RETAINED', formatMoneyCr(r.deduction_cr)]),
      ...teamBought.map((s) => [s.name, roleLabel(s.playing_role), s.nationality, s.acquisition_method, formatMoneyCr(s.final_price_cr)]),
    ];

    if (y > 245) {
      doc.addPage();
      y = 16;
    }

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`${f.name} (${f.franchise_code}) — Remaining: ${formatMoneyCr(f.remaining_purse_cr)}`, 14, y);

    autoTable(doc, {
      startY: y + 2,
      head: [['Player', 'Role', 'Nationality', 'Acquisition', 'Price']],
      body: rows.length ? rows : [['No players acquired in session catalog', '-', '-', '-', '-']],
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [23, 37, 68], textColor: [248, 226, 140] },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  // Unsold Players Summary
  if (unsoldLots.length > 0) {
    doc.addPage();
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(`4. Unsold Players (${unsoldLots.length})`, 14, 16);
    autoTable(doc, {
      startY: 20,
      head: [['Player', 'Role', 'Nationality', 'Base Price', 'Previous Team']],
      body: unsoldLots.map((u) => [
        u.name,
        roleLabel(u.playing_role),
        u.nationality,
        formatMoneyCr(u.base_price_cr),
        u.previous_franchise_code || 'None',
      ]),
      styles: { fontSize: 8.5, cellPadding: 2.2 },
      headStyles: { fillColor: [80, 20, 30], textColor: [255, 255, 255] },
    });
  }

  doc.save(`IPL_${room.season_year}_${room.room_code}_Auction_Report.pdf`);
}

export function exportLeaderboardCsv(snapshot: RoomSnapshot) {
  const { room, franchises, teamAnalysis = [] } = snapshot;
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const lines: string[] = [
    'Rank,Franchise Code,Franchise Name,Squad Count,Whole Squad Rating (/100),Playing XI Rating (/100),Combined Score (/100),XI Mode,Remaining Purse (Cr)',
  ];

  for (const a of teamAnalysis) {
    const meta = franchises.find((f) => f.franchise_code === a.franchiseCode);
    lines.push(
      [
        `#${a.rank}`,
        a.franchiseCode,
        meta?.name || a.franchiseCode,
        `${a.squadCount}/${room.config.maxSquadSize}`,
        a.squadRating.toFixed(1),
        a.playingXiRating.toFixed(1),
        a.combinedScore.toFixed(1),
        a.xiMode,
        meta ? meta.remaining_purse_cr.toFixed(2) : '0.00',
      ]
        .map(esc)
        .join(',')
    );
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `IPL_${room.season_year}_${room.room_code}_Leaderboard.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportLeaderboardPdf(snapshot: RoomSnapshot) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { room, franchises, teamAnalysis = [] } = snapshot;

  doc.setFillColor(6, 13, 30);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(212, 175, 55);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(`FINAL TEAM ANALYZER LEADERBOARD`, 14, 14);
  doc.setTextColor(220, 226, 238);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `${room.title}  |  Room ${room.room_code} (Round ${room.auction_round_number || 1})  |  IPL ${room.season_year} ${room.auction_type}`,
    14,
    22
  );
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 27);

  autoTable(doc, {
    startY: 40,
    head: [['Rank', 'Franchise', 'Squad Size', 'Whole Squad (/100)', 'Playing XI (/100)', 'Combined (/100)', 'XI Mode', 'Purse Left']],
    body: teamAnalysis.map((a) => {
      const meta = franchises.find((f) => f.franchise_code === a.franchiseCode);
      return [
        `#${a.rank}`,
        `${a.franchiseCode} - ${meta?.name || a.franchiseCode}`,
        `${a.squadCount}/${room.config.maxSquadSize}`,
        a.squadRating.toFixed(1),
        a.playingXiRating.toFixed(1),
        a.combinedScore.toFixed(1),
        a.xiMode === 'AUTO_PREVIEW' ? 'Auto Preview' : a.xiMode,
        meta ? formatMoneyCr(meta.remaining_purse_cr) : '₹0',
      ];
    }),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [10, 20, 43], textColor: [212, 175, 55] },
  });

  doc.save(`IPL_${room.season_year}_${room.room_code}_Leaderboard.pdf`);
}
