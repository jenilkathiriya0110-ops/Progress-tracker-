import type { CoreSubject, ExamInfo, ScheduleDay, TaskSubject } from '../types';

export const CORE_SUBJECTS: CoreSubject[] = ['Physics', 'Maths', 'Chemistry'];

export const EXAMS: ExamInfo[] = [
  {
    id: 'physics',
    name: 'Physics',
    shortName: 'Physics',
    code: '042',
    date: '2027-02-16',
    time: '10:30 AM – 1:30 PM',
    accent: '#6366f1',
  },
  {
    id: 'chemistry',
    name: 'Chemistry',
    shortName: 'Chem',
    code: '043',
    date: '2027-02-27',
    time: '10:30 AM – 1:30 PM',
    accent: '#10b981',
  },
  {
    id: 'english',
    name: 'English Core',
    shortName: 'English',
    code: '301',
    date: '2027-03-05',
    time: '10:30 AM – 1:30 PM',
    accent: '#f59e0b',
  },
  {
    id: 'maths',
    name: 'Mathematics',
    shortName: 'Maths',
    code: '041',
    date: '2027-03-09',
    time: '10:30 AM – 1:30 PM',
    accent: '#ec4899',
  },
  {
    id: 'ip',
    name: 'Informatics Practices',
    shortName: 'IP',
    code: '065',
    date: '2027-03-31',
    time: '10:30 AM – 1:30 PM',
    accent: '#06b6d4',
  },
];

export const PHASE_TITLES: Record<1 | 2 | 3 | 4, string> = {
  1: 'Phase 1: Full Syllabus Revision',
  2: 'Phase 2: Timed Sample Papers & Practicals',
  3: 'Phase 3: Final Physics Lockdown',
  4: 'Phase 4: Board Exam Dates & Gap Days',
};

function inferSubject(text: string): TaskSubject {
  const t = text.toLowerCase();
  if (t.startsWith('exam:')) return 'Exam';
  if (t.startsWith('physics') || t.includes('physics sample paper')) return 'Physics';
  if (t.startsWith('chem') || t.includes('chemistry sample paper') || t.includes('chemistry mock')) return 'Chemistry';
  if (t.startsWith('maths') || t.includes('maths sample paper')) return 'Maths';
  if (t.startsWith('eng:') || t.startsWith('english')) return 'English';
  if (t.startsWith('ip:') || t.startsWith('ip ') || t.includes('ip sample paper')) return 'IP';
  return 'General';
}

function phase1Day(
  date: string,
  physics: string,
  chemistry: string,
  maths: string,
  ipEng: string
): ScheduleDay {
  const extraSubject: TaskSubject = ipEng.startsWith('IP:')
    ? 'IP'
    : ipEng.startsWith('Eng:')
      ? 'English'
      : 'General';
  const extraLabel =
    extraSubject === 'IP'
      ? 'IP (065)'
      : extraSubject === 'English'
        ? 'English (301)'
        : 'Evening / Recap';
  return {
    date,
    phase: 1,
    phaseTitle: PHASE_TITLES[1],
    note: 'Core PCM blocks in morning/afternoon; IP/English or recap in the evening.',
    tasks: [
      { id: `${date}-phy`, subject: 'Physics', label: 'Physics (042)', title: physics },
      { id: `${date}-chem`, subject: 'Chemistry', label: 'Chemistry (043)', title: chemistry },
      { id: `${date}-math`, subject: 'Maths', label: 'Mathematics (041)', title: maths },
      { id: `${date}-extra`, subject: extraSubject, label: extraLabel, title: ipEng },
    ],
  };
}

function phase2Day(date: string, primary: string, evening: string): ScheduleDay {
  return {
    date,
    phase: 2,
    phaseTitle: PHASE_TITLES[2],
    note: 'Sit every mock paper at 10:30 AM – 1:30 PM to match your real board exam timing.',
    tasks: [
      {
        id: `${date}-primary`,
        subject: inferSubject(primary),
        label: 'Primary Task (10:30 AM – 1:30 PM)',
        title: primary,
      },
      {
        id: `${date}-evening`,
        subject: inferSubject(evening),
        label: 'Evening / Error-Fix Task',
        title: evening,
      },
    ],
  };
}

function phase3Day(date: string, focus: string): ScheduleDay {
  return {
    date,
    phase: 3,
    phaseTitle: PHASE_TITLES[3],
    note: 'Final Physics lockdown before the 16 Feb board exam.',
    tasks: [
      {
        id: `${date}-focus`,
        subject: 'Physics',
        label: 'Daily Focus',
        title: focus,
      },
    ],
  };
}

function phase4Day(date: string, target: string, isExam = false, rangeLabel?: string): ScheduleDay {
  return {
    date,
    phase: 4,
    phaseTitle: PHASE_TITLES[4],
    note: isExam ? 'Board Exam Day — 10:30 AM – 1:30 PM' : rangeLabel ? `From schedule block: ${rangeLabel}` : undefined,
    tasks: [
      {
        id: `${date}-target`,
        subject: isExam ? 'Exam' : inferSubject(target),
        label: isExam ? 'Board Exam' : 'Exam / Gap Target',
        title: target,
        isExam,
      },
    ],
  };
}

function expandRange(startDay: number, endDay: number, monthStr: string, target: string, rangeLabel: string): ScheduleDay[] {
  const days: ScheduleDay[] = [];
  for (let d = startDay; d <= endDay; d++) {
    const dd = String(d).padStart(2, '0');
    days.push(phase4Day(`2027-${monthStr}-${dd}`, target, false, rangeLabel));
  }
  return days;
}

export const SCHEDULE: ScheduleDay[] = [
  // Phase 1: Full Syllabus Revision (23 Dec 2026 – 15 Jan 2027) — 24 days
  phase1Day('2026-12-23', 'Electric Charges & Fields', 'Solutions (Formulas & Numericals)', 'Relations & Functions', 'IP: Pandas Series'),
  phase1Day('2026-12-24', 'Electrostatic Potential & Capacitance', 'Electrochemistry (Nernst, Conductance)', 'Inverse Trigonometric Functions', 'Eng: Flamingo Prose (Ch 1–2)'),
  phase1Day('2026-12-25', 'Current Electricity (Circuits, Kirchhoff)', 'Chemical Kinetics (Rate laws, Half-life)', 'Matrices', 'IP: Pandas DataFrame (loc/iloc)'),
  phase1Day('2026-12-26', 'Moving Charges & Magnetism', 'd & f Block Elements (NCERT trends)', 'Determinants', 'Eng: Writing Skills — Notice & Invitation'),
  phase1Day('2026-12-27', 'Weekly Mistake Notebook + Revision', 'Weekly Mistake Notebook + Revision', 'Weekly Misc Exercise Backlog', 'Catch-up / Rest evening'),
  phase1Day('2026-12-28', 'Magnetism & Matter', 'Coordination Compounds (CFT, Isomerism)', 'Continuity & Differentiability', 'IP: Boolean Indexing & CSV I/O'),
  phase1Day('2026-12-29', 'Electromagnetic Induction', 'Haloalkanes & Haloarenes (SN1/SN2)', 'Application of Derivatives', 'Eng: Flamingo Prose (Ch 3–4)'),
  phase1Day('2026-12-30', 'Alternating Current (LCR, Resonance)', 'Alcohols, Phenols & Ethers', 'Indefinite Integrals (Part 1)', 'IP: Matplotlib (Line & Bar plots)'),
  phase1Day('2026-12-31', 'Electromagnetic Waves', 'Aldehydes & Ketones (Named Reactions)', 'Indefinite Integrals (Part 2)', 'Eng: Letter to Editor & Job Application'),
  phase1Day('2027-01-01', 'Ray Optics (Mirrors & Lenses)', 'Carboxylic Acids (Conversions)', 'Definite Integrals', 'IP: Matplotlib (Histograms & savefig)'),
  phase1Day('2027-01-02', 'Ray Optics (Optical Instruments)', 'Amines (Distinction tests, Basicity)', 'Application of Integrals', 'Eng: Flamingo Prose (Ch 5–8)'),
  phase1Day('2027-01-03', 'Weekly Mistake Notebook + Optics PYQs', 'Organic Named Reactions Sheet', 'Calculus Formula Drill', 'Catch-up / Rest evening'),
  phase1Day('2027-01-04', 'Wave Optics (Interference, Diffraction)', 'Biomolecules', 'Differential Equations', 'IP: SQL Math, Text & Date Functions'),
  phase1Day('2027-01-05', 'Dual Nature of Radiation & Matter', 'Physical Chem Numericals Drill', 'Vectors', 'Eng: Flamingo Poetry (All poems)'),
  phase1Day('2027-01-06', 'Atoms', 'Inorganic Reasoning Qs (NCERT)', '3D Geometry (Lines & Shortest Dist.)', 'IP: SQL Aggregate, GROUP BY, HAVING'),
  phase1Day('2027-01-07', 'Nuclei', 'Organic Road-Map Conversions', 'Linear Programming (LPP)', 'Eng: Vistas (All chapters summary)'),
  phase1Day('2027-01-08', 'Semiconductor Electronics', 'Full Organic Distinction Tests', "Probability (Bayes' Theorem)", 'IP: SQL Equi-joins & NULL'),
  phase1Day('2027-01-09', 'Electrostatics + Current PYQs', 'Solutions + Electrochem PYQs', 'Matrices, Det. & Vectors PYQs', 'Eng: Article & Report Writing'),
  phase1Day('2027-01-10', 'Weekly Mistake Notebook + Derivations', 'Full Chem NCERT Back-Exercise Review', 'Calculus Hard PYQs', 'Rest / Practical File Check'),
  phase1Day('2027-01-11', 'Magnetism + EMI/AC PYQs', 'Kinetics + d/f Block PYQs', '3D + Probability PYQs', 'IP: Unit 3 Networking (Topologies/Devices)'),
  phase1Day('2027-01-12', 'Optics (Ray + Wave) PYQs', 'Coordination + Haloalkanes PYQs', 'Relations, ITF, Diff. Eq. PYQs', 'IP: Unit 3 Campus Case Studies'),
  phase1Day('2027-01-13', 'Modern Physics + Semicond. PYQs', 'Alcohols + Aldehydes PYQs', 'Full NCERT Misc Revision (Part 1)', 'IP: Unit 4 Societal Impacts & IPR'),
  phase1Day('2027-01-14', 'Ray Diagrams & Circuit Diagrams', 'Amines + Biomolecules PYQs', 'Full NCERT Misc Revision (Part 2)', 'IP: Cybercrime, IT Act & E-waste'),
  phase1Day('2027-01-15', 'Complete Physics Formula Sheet', 'Complete Organic Reactions Sheet', 'Complete Maths Formula Sheet', 'Eng: 2 Unseen Passages (Timed)'),

  // Phase 2: Timed Sample Papers & Practicals (16 Jan – 5 Feb 2027) — 21 days
  phase2Day('2027-01-16', 'Chemistry Sample Paper #1', '1 hr Marking Scheme Check + Error Log'),
  phase2Day('2027-01-17', 'Weak chapter revision (PCM)', 'Rest + Practical Viva prep'),
  phase2Day('2027-01-18', 'Fix Chemistry Paper #1 mistakes', 'IP Sample Paper #1 (or Practical file)'),
  phase2Day('2027-01-19', 'Physics Sample Paper #1', '1 hr Marking Scheme Check + SI units'),
  phase2Day('2027-01-20', 'Fix Physics Paper #1 mistakes', 'English Literature & Writing review'),
  phase2Day('2027-01-21', 'Maths Sample Paper #1', '1 hr Marking Scheme Check + Step-marking'),
  phase2Day('2027-01-22', 'Fix Maths Paper #1 mistakes', 'IP SQL & Pandas code writing practice'),
  phase2Day('2027-01-23', 'Chemistry Sample Paper #2', '1 hr Marking Scheme Check'),
  phase2Day('2027-01-24', 'Mistake Notebook review (All subjects)', 'Rest / Recharge'),
  phase2Day('2027-01-25', 'Fix Chemistry Paper #2 mistakes', 'English Sample Paper #1 (Timed)'),
  phase2Day('2027-01-26', 'Physics Sample Paper #2', '1 hr Marking Scheme Check'),
  phase2Day('2027-01-27', 'Fix Physics Paper #2 mistakes', 'Practical Viva / Lab Manual review'),
  phase2Day('2027-01-28', 'Maths Sample Paper #2', '1 hr Marking Scheme Check'),
  phase2Day('2027-01-29', 'Fix Maths Paper #2 mistakes', 'IP Sample Paper #2 (Timed)'),
  phase2Day('2027-01-30', 'Chemistry Sample Paper #3', '1 hr Marking Scheme Check'),
  phase2Day('2027-01-31', 'Mistake Notebook review', 'Rest / Recharge'),
  phase2Day('2027-02-01', 'Physics Sample Paper #3', '1 hr Marking Scheme Check'),
  phase2Day('2027-02-02', 'Maths Sample Paper #3', '1 hr Marking Scheme Check'),
  phase2Day('2027-02-03', 'Chemistry Sample Paper #4', '1 hr Marking Scheme Check'),
  phase2Day('2027-02-04', 'Physics Sample Paper #4', '1 hr Marking Scheme Check'),
  phase2Day('2027-02-05', 'Maths Sample Paper #4', 'Wrap up pending IP/English errors'),

  // Phase 3: Final Physics Lockdown (6 Feb – 15 Feb 2027) — 10 days
  phase3Day('2027-02-06', 'Physics: Electrostatics, Capacitance & Current Electricity (Derivations + PYQs)'),
  phase3Day('2027-02-07', 'Physics: Moving Charges, Magnetism, EMI & AC (Derivations + Numericals)'),
  phase3Day('2027-02-08', 'Physics: EM Waves, Ray Optics & Wave Optics (All ray diagrams + numericals)'),
  phase3Day('2027-02-09', 'Physics: Dual Nature, Atoms, Nuclei & Semiconductors (NCERT + PYQs)'),
  phase3Day('2027-02-10', 'Physics Sample Paper #5 (10:30 AM – 1:30 PM) + 1 hr Maths formula warm-up'),
  phase3Day('2027-02-11', 'Fix Paper #5 errors + 1 hr Chemistry organic reactions warm-up'),
  phase3Day('2027-02-12', 'Physics Sample Paper #6 (10:30 AM – 1:30 PM) + check marking scheme'),
  phase3Day('2027-02-13', 'All NCERT Back Exercises & Exemplar MCQs/Assertion-Reason'),
  phase3Day('2027-02-14', 'Complete Derivations, SI Units & Ray/Circuit Diagrams recap'),
  phase3Day('2027-02-15', 'Mistake Notebook + Formula Sheet only. Pack admit card/stationery. Sleep by 10:30 PM.'),

  // Phase 4: Board Exam Dates & Gap Days (16 Feb – 31 Mar 2027) — 44 days
  phase4Day('2027-02-16', 'EXAM: PHYSICS (042) (10:30 AM – 1:30 PM)', true),
  phase4Day('2027-02-17', 'Rest after exam → Chem: Solutions (Formulas & Numericals)'),
  phase4Day('2027-02-18', 'Chem: Electrochemistry + Chemical Kinetics'),
  phase4Day('2027-02-19', 'Chem: d & f Block + Coordination Compounds (NCERT line-by-line)'),
  phase4Day('2027-02-20', 'Chem: Haloalkanes & Haloarenes + Alcohols, Phenols & Ethers'),
  phase4Day('2027-02-21', 'Chem: Aldehydes, Ketones & Carboxylic Acids'),
  phase4Day('2027-02-22', 'Chem: Amines + Biomolecules + All Distinction Tests'),
  phase4Day('2027-02-23', 'Chemistry Sample Paper (10:30 AM – 1:30 PM) + 45 min Maths Calculus'),
  phase4Day('2027-02-24', 'Chem: NCERT In-text & Reasoning Qs + 45 min Maths PYQs'),
  phase4Day('2027-02-25', 'Chemistry Mock Paper #2 + Named Reactions Sheet'),
  phase4Day('2027-02-26', 'Chem: Formula sheet + Mistake Notebook only. Sleep early.'),
  phase4Day('2027-02-27', 'EXAM: CHEMISTRY (043) (10:30 AM – 1:30 PM)', true),
  phase4Day('2027-02-28', 'Half-day rest → Eng: Flamingo Prose summaries & themes'),
  phase4Day('2027-03-01', 'Eng: Flamingo Poetry + Vistas chapters + 1 hr Maths (Matrices/Vectors/3D)'),
  phase4Day('2027-03-02', 'Eng: Writing Skills (all formats) + 1 hr Maths (Calculus)'),
  phase4Day('2027-03-03', 'Eng: Timed Sample Paper (10:30 AM – 1:30 PM) + 2 Unseen Passages'),
  phase4Day('2027-03-04', 'Eng: Formats, poets/authors & Mistake Notebook. Sleep early.'),
  phase4Day('2027-03-05', 'EXAM: ENGLISH CORE (301) (10:30 AM – 1:30 PM)', true),
  phase4Day('2027-03-06', 'Maths: Full Calculus Block (Cont., AOD, Integrals, AOI, Diff. Eq.)'),
  phase4Day('2027-03-07', "Maths: Algebra, Vectors, 3D, LPP & Probability (Bayes' Theorem)"),
  phase4Day('2027-03-08', 'Maths Timed Sample Paper (10:30 AM – 1:30 PM) + Formula sheet. Sleep early.'),
  phase4Day('2027-03-09', 'EXAM: MATHEMATICS (041) (10:30 AM – 1:30 PM)', true),
  ...expandRange(10, 12, '03', 'Decompress after PCM rush (light review of IP syllabus & notes)', '10–12 Mar'),
  ...expandRange(13, 17, '03', 'IP Unit 1: Pandas (Series, DataFrames, CSV) & Matplotlib (plots, savefig)', '13–17 Mar'),
  ...expandRange(18, 22, '03', 'IP Unit 2: SQL (Functions, NULL, GROUP BY, HAVING, Joins)', '18–22 Mar'),
  ...expandRange(23, 24, '03', 'IP Unit 3: Computer Networks (Topologies, Devices, Case studies)', '23–24 Mar'),
  ...expandRange(25, 26, '03', 'IP Unit 4: Societal Impacts (IPR, Licenses, Cybercrime, IT Act, E-waste)', '25–26 Mar'),
  ...expandRange(27, 29, '03', '2–3 Timed IP Sample Papers (10:30 AM – 1:30 PM) + marking-scheme check', '27–29 Mar'),
  phase4Day('2027-03-30', 'IP: Quick syntax recap (Pandas/Matplotlib methods & SQL clauses)'),
  phase4Day('2027-03-31', 'EXAM: INFORMATICS PRACTICES (065) (10:30 AM – 1:30 PM)', true),
];

export const SCHEDULE_BY_DATE: Record<string, ScheduleDay> = Object.fromEntries(
  SCHEDULE.map((day) => [day.date, day])
);

export const SCHEDULE_START = '2026-12-23';
export const SCHEDULE_END = '2027-03-31';
