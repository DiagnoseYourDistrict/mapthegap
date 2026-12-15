// Framework definitions. Each framework is written down as data: which indicators it uses and
// how it groups them. Phase 3 (Action 8) turns this into a full framework engine with
// reviewable rule files; here two frameworks run and the rest show what data they need.

export type Need = { label: string; ind?: string };
export type Framework = {
  id: string; name: string; short: string; status: 'live' | 'planned'; phase?: string;
  what: string; charts: string; caveat?: string; needs: Need[];
  stages?: { name: string; inds: string[] }[];
};

export const FRAMEWORKS: Framework[] = [
  {
    id: 'peer', name: 'Peer gaps', short: 'Peer gaps', status: 'live',
    what: 'Ranks the place against its peers (all districts in India, or blocks in the same state) on every indicator, on the same year. Worst fifth when at least 80% of peers do better; below most at 60%; best fifth at 20% or less.',
    charts: 'Ranked list of gaps and strengths, with the linked programmes.',
    caveat: 'A rank is not a diagnosis. Small differences between places can be survey noise.',
    needs: [],
  },
  {
    id: 'lifecycle', name: 'Life-cycle view', short: 'Life cycle', status: 'live',
    what: 'Orders indicators from before birth to working age, so you can see at which stage of life people in this place fall behind their peers.',
    charts: 'A life-course strip: one card per stage, coloured by the weakest indicator in it.',
    caveat: 'Old age has no indicator yet (NSAP pension coverage is planned). Indicators come from different years.',
    needs: [{ label: 'Pension coverage, NSAP' }, { label: 'Learning levels, PARAKH / NAS' }],
    stages: [
      { name: 'Pregnancy and birth', inds: ['h33', 'h42'] },
      { name: 'Early childhood (0-5)', inds: ['h49', 'h72', 'h73', 'h74', 'h76', 'h81'] },
      { name: 'School age (6-17)', inds: ['h1', 'oos', 'psch', 'ssch', 'v_hs'] },
      { name: 'Adolescence and youth', inds: ['h16', 'h18', 'h15'] },
      { name: 'Working age', inds: ['wpr', 'fwpr', 'farmw', 'agl', 'nonfarmhh', 'nfjobs', 'pov'] },
      { name: 'Old age', inds: [] },
    ],
  },
  {
    id: 'binding', name: 'Binding constraints (growth diagnostics)', short: 'Binding constraints', status: 'planned', phase: 'Phase 3, Actions 8 and 9',
    what: 'Hausmann, Rodrik and Velasco decision tree for each sector. Each branch, such as "low returns" or "high cost of finance", is marked red, amber or green from peer-gap and trend tests.',
    charts: 'A clickable decision tree, with peer-gap bars for each branch.',
    caveat: 'A flag is a signal for local inquiry, not a verdict. The method relies on local evidence that national data cannot give.',
    needs: [{ label: 'Bank credit and deposits (RBI)' }, { label: 'All-weather roads', ind: 'v_road' }, { label: 'Electricity', ind: 'v_power' }, { label: 'Skills: literacy', ind: 'lit' },
      { label: 'Health: stunting', ind: 'h73' }, { label: 'Market access: public transport', ind: 'v_transport' }, { label: 'Wages and prices (PLFS)' }, { label: 'Irrigation', ind: 'irrig' }],
  },
  {
    id: 'sdg', name: 'SDG India Index and Aspirational Districts', short: 'SDG and Aspirational', status: 'planned', phase: 'Phase 2 data, Phase 3 view',
    what: 'Distance to the national target, and progress between rounds, on NITI Aayog\'s official indicator lists.',
    charts: 'Distance-to-target bars, change between rounds, rank against all districts.',
    needs: [{ label: 'NITI Aayog indicator lists and targets' }, { label: 'Stunting', ind: 'h73' }, { label: 'Institutional births', ind: 'h42' }, { label: 'Full immunisation', ind: 'h49' },
      { label: 'UDISE+ schools and enrolment' }, { label: 'HMIS service delivery' }],
  },
  {
    id: 'pai', name: 'Panchayat Advancement Index (9 localised SDG themes)', short: 'Panchayat Advancement Index', status: 'planned', phase: 'Phase 2, Action 6',
    what: 'Gram panchayat scores on the nine LSDG themes from the Ministry of Panchayati Raj, summed up to block and district. This is the only source used at panchayat level.',
    charts: 'Scores on the 9 themes, and a ranked list of panchayats in each block.',
    needs: [{ label: 'PAI 2022-23 and later scores (pai.gov.in)' }, { label: 'LGD codes for gram panchayats' }],
  },
  {
    id: 'capability', name: 'Capability approach and multidimensional poverty', short: 'Capability and MPI', status: 'planned', phase: 'Phase 3',
    what: 'Deprivations across health, education and living standards, as in NITI Aayog\'s Multidimensional Poverty Index (Alkire-Foster).',
    charts: 'Stacked deprivation bars and a capability wheel.',
    needs: [{ label: 'NITI MPI district results' }, { label: 'Stunting', ind: 'h73' }, { label: 'Women with 10+ years of schooling', ind: 'h15' }, { label: 'Electricity', ind: 'h7' },
      { label: 'Improved sanitation', ind: 'h9' }, { label: 'Clean cooking fuel', ind: 'h10' }, { label: 'Housing', ind: 'kutcha' }],
  },
  {
    id: 'toc', name: 'Theory of change', short: 'Theory of change', status: 'planned', phase: 'Phase 3',
    what: 'Inputs, activities, outputs and outcomes for one sector, each with its indicator and status.',
    charts: 'A results chain coloured by status.',
    needs: [{ label: 'Scheme spending and coverage (outputs)' }, { label: 'NFHS and UDISE+ outcomes' }],
  },
  {
    id: 'complexity', name: 'Economic complexity and structural change', short: 'Growth and complexity', status: 'planned', phase: 'Phase 2 data, Phase 3 view',
    what: 'Sector mix, location quotients and nearby sectors with growth potential, in the style of the Growth Lab\'s Atlas.',
    charts: 'Treemap of jobs by sector, location-quotient bars, 30-year sector shares.',
    needs: [{ label: 'Non-farm jobs', ind: 'nfjobs' }, { label: 'Manufacturing share', ind: 'mfgshare' }, { label: 'Jobs by industry code (Economic Census via SHRUG)' },
      { label: 'Udyam MSME registrations' }, { label: 'District exports (DGCI&S)' }],
  },
];
