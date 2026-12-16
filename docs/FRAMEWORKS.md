# MapTheGap framework rulebook

Generated from `src/frameworks/*.json` by `pipeline/frameworks_doc.py`. Each framework is a rule file: change the JSON to change the logic, then re-run this script.
Every colour on the Frameworks page is computed in the browser from these rules and the published data; nothing is scored by hand.

## 1. Binding constraints (growth diagnostics)

Growth diagnostics (Hausmann, Rodrik and Velasco) asks which single constraint, if relaxed, would do most for the outcome, instead of listing everything that is wrong. It works down a decision tree and looks for symptoms: a binding constraint has a high 'shadow price' (it is scarce where outcomes are poor), moves with the outcome, and is something people try to get around. MapTheGap applies the same logic to four sectors. The growth tree follows Hausmann, Rodrik and Velasco; the health and nutrition tree follows UNICEF's conceptual framework of immediate, underlying and enabling causes; the women's work tree follows the demand, supply and norms review by Fletcher, Pande and Troyer Moore.

**Tests**

- **Gap to similar places.** Among the 10 most similar places (see 'Similar places'), the share that do better. Flag at 7 or more of 10. A place in the worst fifth of all peers is also flagged. (Hausmann, Klinger and Wagner's first test: a binding constraint is scarcer where outcomes are poor.)
- **Falling behind.** Change between the two latest rounds, compared with the median change among all peers. Flag when the place improved by less than the median place (or got worse). Shown only where two rounds exist. (A constraint that is tightening relative to others is more likely to bind.)
- **Moves with the outcome.** Rank correlation (Spearman) between this indicator and the tree's outcome across all districts in India. 'Strong' at 0.4 or more in the expected direction, 'some' at 0.2 to 0.4, otherwise 'weak'. This is the same for every place; it says whether the branch matters for the outcome in India, not whether it causes it. (Hausmann, Klinger and Wagner's second test: movements in the constraint go with movements in the objective.)

**Status rule.** Each indicator gets a status. Red, 'likely binding': the gap test flags it and it is either falling behind or moves strongly with the outcome. Amber, 'watch': the gap test flags it, or it is falling behind while at least half of similar places do better. Green, 'not binding here': at most 4 of 10 similar places do better and it is not falling behind. Otherwise 'no clear signal'. Grey: no data. A branch averages its indicators (red 3, amber 2, no clear signal 1, green 0): red at 2.3 or more, amber at 1.5, no clear signal at 0.7, otherwise green. A parent shows the colour of its worst branch, so you can see where to look.

**Label.** Signals for local inquiry, not a verdict. These are signals for local inquiry, not a diagnosis. Growth diagnostics depends on local evidence (prices, wages, interest rates, interviews with firms and households) that national data cannot give. Use the red branches to decide what to look into first.

### Livelihoods and growth

After Hausmann, Rodrik and Velasco (2008). Outcome used for the co-movement test: Non-farm jobs per 1,000 people. Outcome indicators shown: Non-farm jobs per 1,000 people; Rural consumption per person (Rs per year); Main workers in farming (cultivators and farm labourers); Night-time light per km² (VIIRS); Multidimensionally poor population (NITI MPI headcount).

- **Too little private investment and non-farm work**: Is the economy creating enough non-farm jobs and income?
  - **High cost of finance**: Is it hard or costly to borrow?
    - **Poor local finance**: Are banks, ATMs and SHG credit within reach? Indicators: Villages with a bank; Villages with an ATM; Self-help groups that have taken a bank loan; Households in women's self-help groups.
    - **Bad national or international finance**: Macro credit conditions *Data gap: Set nationally, the same for every district; not tested here.*
  - **Low social returns**: Would investment pay even if investors kept the gains?
    - **Poor geography and land**: Is farming held back by water and land? Indicators: Irrigated share of net sown area; Irrigated share of village farmland (2011).
    - **Low human capital**: Do workers have the skills and health firms need? Indicators: Literacy rate (age 7+); Female literacy rate (age 7+); Women 15-49 with 10+ years of schooling; Stunted children under 5.
    - **Bad infrastructure**: Are roads, transport, power and internet in place? Indicators: Villages connected by an all-weather road; Villages with public transport; Villages with electricity for domestic use; Villages with broadband.
  - **Low appropriability**: Do investors expect to keep the returns?
    - **Government failures (micro risks)**: Do local institutions work? Indicators: PAI theme 8: good governance; PAI theme 6: self-sufficient infrastructure. *Data gap: Property rights, corruption and tax burden are not measured at district level.*
    - **Market failures (coordination and self-discovery)**: Are there markets to sell in, and firms beyond self-employment? Indicators: Villages with a mandi or regulated market; Villages with a weekly haat; Villages with a food storage warehouse; Hired workers as share of non-farm jobs; Manufacturing share of non-farm jobs.

### Education

After Hausmann, Rodrik and Velasco's logic applied to schooling: access, readiness, quality and girls. Outcome used for the co-movement test: Female literacy rate (age 7+). Outcome indicators shown: Literacy rate (age 7+); Female literacy rate (age 7+); Women 15-49 with 10+ years of schooling; Women 15-49 who are literate.

- **Low education attainment**: Are people completing school and literate?
  - **Children are not in school**: Is the problem getting and keeping children in school?
    - **Too few schools nearby**: Is there a school within reach? Indicators: Primary schools per 10,000 rural people; Secondary schools per 10,000 rural people; Villages with a high school.
    - **Hard to reach school**: Can children travel to secondary school? Indicators: Villages connected by an all-weather road; Villages with public transport.
    - **Families pull children out**: Do poverty, child labour or early marriage pull children out? Indicators: Children not attending school, per 1,000 people; Rural poverty rate; Main workers who are farm labourers; Women 20-24 married before 18.
  - **In school but not learning**: Do children who attend actually learn?
    - **Children start school unready**: Are young children well nourished and in pre-school? Indicators: Stunted children under 5; Children age 5 who attended pre-primary school.
    - **Teaching quality**: Learning levels, teachers and classrooms *Data gap: Needs PARAKH Rashtriya Sarvekshan and UDISE+ data, not included in this site.*
  - **Girls are left behind**: Are girls and women behind boys and men? Indicators: Female literacy rate (age 7+); Females 6+ who ever attended school; Women 15-49 with 10+ years of schooling; Women 20-24 married before 18.

### Health and nutrition

After UNICEF Conceptual Framework (2021); Black et al. (2013). Outcome used for the co-movement test: Stunted children under 5. Outcome indicators shown: Stunted children under 5; Wasted children under 5; Anaemic children 6-59 months; Anaemic women 15-49.

- **Children are undernourished**: Are children stunted, wasted or anaemic?
  - **Immediate causes**: Are children's diets and care adequate?
    - **Poor infant and child diets**: Are babies breastfed and young children fed a diverse, frequent diet? Indicators: Children 6-23 months with an adequate diet; Children breastfed within one hour of birth; Children under 6 months exclusively breastfed.
    - **Disease and missed prevention**: Are children protected from disease? Indicators: Children 12-23 months fully vaccinated; Children 9-35 months with vitamin A in last 6 months.
  - **Underlying causes**: Are services, homes and mothers able to support good nutrition?
    - **Weak maternal and child services**: Do mothers get antenatal care, iron and safe births? Indicators: Mothers with 4+ antenatal visits; Mothers with an antenatal check-up in the first trimester; Mothers who took iron folic acid for 100+ days; Institutional births; Mothers with postnatal care within 2 days.
    - **Unsafe water, sanitation and cooking fuel**: Is the home environment healthy? Indicators: Population using improved sanitation; Population using an improved drinking-water source; Households using clean cooking fuel.
    - **Mothers' own health and status**: Are mothers well nourished, adult and educated? Indicators: Women with below-normal BMI; Pregnant women who are anaemic; Women 20-24 married before 18; Girls 15-19 already mothers or pregnant; Women 15-49 with 10+ years of schooling.
    - **Poverty and household food security**: Can households afford enough food? Indicators: Rural poverty rate; Rural consumption per person (Rs per year).
  - **Enabling conditions**: Do health systems and local government support families?
    - **Facilities within reach**: Are there health centres and anganwadis nearby? Indicators: Villages with a primary health centre; Villages with a health sub-centre; Villages with an anganwadi centre.
    - **Cost of care**: Are families protected from health costs? Indicators: Households with health insurance; Out-of-pocket cost per delivery in a public facility.
    - **Local governance for health**: Do panchayats score well on health and child-friendliness? Indicators: PAI theme 2: healthy panchayat; PAI theme 3: child-friendly panchayat.

### Women's work

After Fletcher, Pande and Troyer Moore (2019); Klasen and Pieters (2015). Outcome used for the co-movement test: Female work participation rate. Outcome indicators shown: Female work participation rate; Women as share of non-farm workers; Establishments owned by women.

- **Few women in paid work**: Are women working for pay or running businesses?
  - **Few suitable jobs (demand)**: Are there non-farm jobs nearby that women can take?
    - **Few local non-farm jobs**: Is there non-farm work close to home? Indicators: Non-farm jobs per 1,000 people; Services jobs per 1,000 people; Households mainly in non-farm activity.
    - **Hard to travel to work**: Can women travel safely to work? Indicators: Villages with public transport; Villages connected by an all-weather road.
  - **Women cannot take up work (supply)**: Do care work, chores, early marriage or skills keep women home?
    - **Childcare and household chores**: Is there childcare, piped water and clean fuel to free up time? Indicators: Villages with an anganwadi centre; Villages fully covered by piped water; Households using clean cooking fuel.
    - **Early marriage and childbearing**: Do girls marry and have children young? Indicators: Women 20-24 married before 18; Girls 15-19 already mothers or pregnant; Unmet need for family planning.
    - **Education and skills**: Do women have the schooling jobs ask for? Indicators: Female literacy rate (age 7+); Women 15-49 with 10+ years of schooling.
  - **Norms and agency**: Do norms, collectives and money control hold women back?
    - **Son preference and gender norms**: Do sex ratios show son preference? Indicators: Sex ratio at birth, last five years; Child sex ratio, age 0-6 (girls per 1,000 boys).
    - **Women's collectives and credit**: Are women in SHGs with access to credit? Indicators: Households in women's self-help groups; Self-help groups that have taken a bank loan.
    - **Women-friendly local government**: Do panchayats score well on women's issues? Indicators: PAI theme 9: women-friendly panchayat.

**Sources**

- Hausmann, R., Rodrik, D. and Velasco, A. (2005). Growth diagnostics. Growth Lab working paper; published in Serra and Stiglitz (eds, 2008), The Washington Consensus Reconsidered, Oxford University Press. <https://growthlab.hks.harvard.edu/publications/growth-diagnostics>
- Hausmann, R., Klinger, B. and Wagner, R. (2008). Doing Growth Diagnostics in Practice: A 'Mindbook'. CID Working Paper 177, Harvard University. <https://growthlab.hks.harvard.edu/publications/doing-growth-diagnostics-practice-mindbook>
- UNICEF (2021). UNICEF Conceptual Framework on the Determinants of Maternal and Child Nutrition. <https://www.unicef.org/documents/conceptual-framework-nutrition>
- Black, R.E. et al. (2013). Maternal and child undernutrition and overweight in low-income and middle-income countries. The Lancet 382(9890): 427-451. <https://doi.org/10.1016/S0140-6736(13)60937-X>
- Fletcher, E., Pande, R. and Troyer Moore, C. (2019). Women and work in India: descriptive evidence and a review of potential policies. India Policy Forum 2018-19, NCAER.
- Klasen, S. and Pieters, J. (2015). What explains the stagnation of female labor force participation in urban India? World Bank Economic Review 29(3): 449-478. <https://doi.org/10.1093/wber/lhv003>
- Asher, S. and Novosad, P. (2020). Rural roads and local economic development. American Economic Review 110(3): 797-823. <https://doi.org/10.1257/aer.20180268>

## 2. SDG targets and Aspirational Districts

**Distance to target.** SDG India Index normalisation. For an indicator where higher is better: score = 100 × (x − min) / (target − min). Where lower is better: score = 100 × (max − x) / (max − target). min and max are the lowest and highest values among peers (all districts in India, or all blocks in the state) in the same year. Scores are capped at 0 and 100. A goal score is the plain average of its indicator scores, as NITI Aayog does. Bands: Achiever = 100, Front Runner 65 to 99, Performer 50 to 64, Aspirant below 50.

| SDG | Indicator | Target | Basis |
|---|---|---|---|
| 1 No poverty | Multidimensionally poor population (NITI MPI headcount) | 12.4 | SDG 1.2: halve the share of people poor in all dimensions; half of India's 2015-16 NITI MPI headcount (24.85%) |
| 2 Zero hunger | Stunted children under 5 | 6 | NITI Aayog district SDG index target (upper-middle-income average) |
| 2 Zero hunger | Underweight children under 5 | 2.6 | NITI Aayog district SDG index target (upper-middle-income average) |
| 2 Zero hunger | Wasted children under 5 | 3 | WHO and UNICEF 2030 global nutrition target |
| 2 Zero hunger | Anaemic children 6-59 months | 21 | NITI Aayog district SDG index target |
| 2 Zero hunger | Pregnant women who are anaemic | 25.2 | NITI Aayog district SDG index target (halve the 2015-16 level) |
| 2 Zero hunger | Children under 6 months exclusively breastfed | 70 | WHO and UNICEF 2030 global nutrition target |
| 3 Good health and well-being | Institutional births | 100 | SDG 3.1; NITI Aayog district SDG index |
| 3 Good health and well-being | Births attended by skilled health personnel | 100 | SDG 3.1 |
| 3 Good health and well-being | Mothers with 4+ antenatal visits | 100 | SDG 3.1; WHO recommends at least four visits |
| 3 Good health and well-being | Children 12-23 months fully vaccinated | 100 | SDG 3.2; NITI Aayog district SDG index |
| 3 Good health and well-being | Unmet need for family planning | 0 | SDG 3.7 and 5.6; NITI Aayog district SDG index |
| 3 Good health and well-being | Households with health insurance | 100 | SDG 1.3 and 3.8; NITI Aayog district SDG index |
| 3 Good health and well-being | Air pollution: average PM2.5 | 40 | India's annual PM2.5 standard (NAAQS 2009) |
| 4 Quality education | Children age 5 who attended pre-primary school | 100 | SDG 4.2; NEP 2020 universal early childhood education by 2030 |
| 4 Quality education | Women 15-49 who are literate | 100 | SDG 4.6; NEP 2020 100% youth and adult literacy |
| 4 Quality education | Literacy rate (age 7+) | 100 | SDG 4.6; NEP 2020 100% youth and adult literacy |
| 4 Quality education | Female literacy rate (age 7+) | 100 | SDG 4.6; NEP 2020 |
| 4 Quality education | Children not attending school, per 1,000 people | 0 | Right to Education Act 2009: every child 6-14 in school |
| 5 Gender equality | Women 20-24 married before 18 | 0 | SDG 5.3; Prohibition of Child Marriage Act 2006 |
| 5 Gender equality | Sex ratio at birth, last five years | 950 | NITI Aayog district SDG index (natural sex ratio at birth, UNFPA) |
| 6 Clean water and sanitation | Population using an improved drinking-water source | 100 | SDG 6.1; NITI Aayog district SDG index |
| 6 Clean water and sanitation | Population using improved sanitation | 100 | SDG 6.2; NITI Aayog district SDG index |
| 6 Clean water and sanitation | Villages fully covered by piped water | 100 | Jal Jeevan Mission: tap water for every rural household |
| 7 Affordable and clean energy | Population in households with electricity | 100 | SDG 7.1 |
| 7 Affordable and clean energy | Households using clean cooking fuel | 100 | SDG 7.1; NITI Aayog district SDG index |
| 7 Affordable and clean energy | Villages with electricity for domestic use | 100 | SDG 7.1; NITI Aayog district SDG index (villages electrified) |
| 9 Industry, innovation and infrastructure | Villages connected by an all-weather road | 100 | SDG 9.1; NITI Aayog district SDG index (all-weather road access) |
| 9 Industry, innovation and infrastructure | Villages with broadband | 100 | SDG 9.c; NITI Aayog district SDG index (internet in every GP) |
| 11 Sustainable cities and communities | Households with kutcha walls and roof | 0 | SDG 11.1; PMAY-G housing for all |
| 16 Peace, justice and strong institutions | Births of children under 5 registered | 100 | SDG 16.9; NITI Aayog district SDG index |

**Aspirational Districts.** Aspirational Districts distance to frontier. Each indicator is rescaled so that the worst district in India scores 0 and the best (the frontier) scores 100. A theme score is the average of its indicators; the composite uses NITI Aayog's theme weights (Health and Nutrition 30, Education 30, Agriculture and Water 20, Financial Inclusion and Skills 10, Basic Infrastructure 10), re-weighted over the themes that have data. Values beyond a natural ceiling are capped before scaling, so that survey noise does not set the frontier: sex ratio at birth at 950 (NITI's target) and irrigated share at 100%.

| Theme | Weight | Indicators | Note |
|---|---|---|---|
| Health and Nutrition | 30 | Mothers with 4+ antenatal visits; Institutional births; Sex ratio at birth, last five years; Children breastfed within one hour of birth; Underweight children under 5; Stunted children under 5; Wasted children under 5; Children 6-23 months with an adequate diet; Children 12-23 months fully vaccinated | All nine are on NITI's ADP list or closest to it (wasting stands in for SAM and MAM). HMIS service indicators are not included in this site. |
| Education | 30 | Women 15-49 who are literate; Female literacy rate (age 7+); Women 15-49 with 10+ years of schooling; Children age 5 who attended pre-primary school | Learning outcomes carry half of NITI's education weight; PARAKH and UDISE+ data are not included in this site, so this theme is a weak proxy. |
| Agriculture and Water Resources | 20 | Irrigated share of net sown area; Villages with a soil testing centre; Farmers using drip or sprinkler irrigation; Villages with a veterinary hospital; Villages on a milk collection route | Village infrastructure from Mission Antyodaya 2020 stands in for NITI's farm service indicators. |
| Financial Inclusion and Skill Development | 10 | Villages with a bank; Self-help groups that have taken a bank loan; Households in women's self-help groups | PMJDY, Mudra and skilling counts are not included in this site. |
| Basic Infrastructure | 10 | Population in households with electricity; Population using improved sanitation; Population using an improved drinking-water source; Villages connected by an all-weather road; Villages with broadband; Households with kutcha walls and roof | Close to NITI's list: household electricity, toilets, drinking water, roads, internet in GPs, housing. |

Targets come from NITI Aayog's district SDG index or from the national law or mission named beside each one. NFHS district values are survey estimates with margins of a few percentage points, so a score near a band edge is not a firm category. The Aspirational Districts view uses proxies for many of NITI's 49 indicators and is not NITI's official rank.

**Sources**

- NITI Aayog (2018). SDG India Index: methodology (normalisation to targets, Achiever / Front Runner / Performer / Aspirant). <https://sdgindiaindex.niti.gov.in/assets/Files/SDG%20India%20Index%202018%20Methodology.docx>
- NITI Aayog (2024). SDG India Index 2023-24 (PIB release, 12 July 2024). <https://pib.gov.in/PressReleasePage.aspx?PRID=2032857>
- NITI Aayog and UNDP (2021). North Eastern Region District SDG Index and Dashboard 2021-22: target justification. <https://sdgindiaindex.niti.gov.in/ner-assets/Files/Target_Justification_NER_SDG_Index.pdf>
- WHO and UNICEF (2019). The extension of the 2025 maternal, infant and young child nutrition targets to 2030 (wasting below 3%, exclusive breastfeeding at least 70%). <https://data.unicef.org/resources/who-unicef-discussion-paper-nutrition-targets/>
- NITI Aayog (2018). Aspirational Districts: Baseline Ranking, March 2018 (49 indicators; theme weights 30/30/20/10/10; distance to frontier). <https://niti.gov.in/sites/default/files/2018-12/AspirationalDistrictsBaselineRankingMarch2018.pdf>
- NITI Aayog. Aspirational Districts Programme. <https://niti.gov.in/aspirational-districts-programme>
- United Nations. Sustainable Development Goal 1, target 1.2: by 2030, reduce at least by half the proportion of men, women and children living in poverty in all its dimensions according to national definitions. <https://sdgs.un.org/goals/goal1>

## 3. Capability and multidimensional poverty (NITI Aayog MPI)

Amartya Sen's capability approach judges development by what people are able to be and do: to be well nourished, educated, healthy and decently housed. The Alkire-Foster method, used by NITI Aayog for India's National Multidimensional Poverty Index, counts deprivations in these capabilities across three equally weighted dimensions.

**Rule.** The first panel shows NITI Aayog's official district figures: the headcount ratio (H, the share of people deprived in a third or more of the 12 weighted indicators), the intensity (A, the average weighted share of indicators in which poor people are deprived) and the MPI (H × A), for 2019-21 and, where NITI treats the district as comparable, 2015-16. Below, for each of the 12 indicators, the share of people deprived is estimated from the closest published district figure (the 'proxy' column), to show where deprivation comes from. The chart width is the official NITI weight and the height is the deprivation rate, so each block's area is that indicator's weighted contribution. Each indicator is coloured by its rank among districts: worst fifth red, next fifth amber.

**Not the MPI headcount.** The indicator breakdown is not the MPI. A person counts as poor only when their own deprivations add up to a third or more (k = 1/3), which needs household data; district averages cannot show who is deprived in several things at once. For how many people are poor, use the official NITI Aayog figures in the first panel.

| Dimension | Indicator | NITI weight | NITI deprivation cut-off | District proxy | Fit |
|---|---|---|---|---|---|
| Health | Nutrition | 0.1667 | Any child under 5, woman 15-49 or man 15-54 in the household is undernourished | Average of underweight children under 5 and women with below-normal BMI | fair |
| Health | Child and adolescent mortality | 0.0833 | A child or adolescent under 18 died in the household in the last five years | Not in the district fact sheets | none |
| Health | Maternal health | 0.0833 | A woman with a birth in the last five years had fewer than 4 antenatal visits or no skilled birth attendant | At least the larger of: mothers without 4+ antenatal visits; births without skilled personnel | good |
| Education | Years of schooling | 0.1667 | No household member aged 10+ has completed six years of schooling | Women 15-49 who are not literate (an upper bound: other members may be schooled) | weak |
| Education | School attendance | 0.1667 | Any school-age child is not attending school up to class 8 | Not in the district fact sheets | none |
| Standard of living | Cooking fuel | 0.0476 | Cooks with dung, crop residue, shrubs, wood, charcoal or coal | Households without clean cooking fuel | good |
| Standard of living | Sanitation | 0.0476 | Unimproved or no sanitation, or improved but shared | Population without improved sanitation | good |
| Standard of living | Drinking water | 0.0476 | No improved drinking water, or it is 30+ minutes away (round trip) | Population without an improved water source (distance not counted) | good |
| Standard of living | Housing | 0.0476 | Floor of natural materials, or roof or walls of rudimentary materials | Households with kutcha walls and roof (Mission Antyodaya 2020, rural) | fair |
| Standard of living | Electricity | 0.0476 | No electricity | Population without electricity | good |
| Standard of living | Assets | 0.0476 | Owns at most one small asset and no car | Not in the district fact sheets | none |
| Standard of living | Bank account | 0.0476 | No household member has a bank or post office account | Not in the district fact sheets | none |

**Capabilities the MPI leaves out.** Sen stresses agency and freedom as well as material deprivation. These indicators show women's agency and safety, which the MPI does not count. Women 20-24 married before 18; Girls 15-19 already mothers or pregnant; Female work participation rate; Sex ratio at birth, last five years; Households with health insurance.

The official figures are for districts as they were in 2017 (NFHS-5); where a 2011 district has since been split, the figure is for the part that kept most of its people. 2015-16 figures are shown only for the 575 districts NITI Aayog treats as comparable. The indicator breakdown uses proxies from different years (NFHS-5 2019-21, Mission Antyodaya 2020), and four of twelve indicators have no district figure.

**Sources**

- Sen, A. (1999). Development as Freedom. Oxford University Press.
- Alkire, S. and Foster, J. (2011). Counting and multidimensional poverty measurement. Journal of Public Economics 95(7-8): 476-487. <https://doi.org/10.1016/j.jpubeco.2010.11.006>
- NITI Aayog (2021). National Multidimensional Poverty Index: Baseline Report (12 indicators, weights, k = 1/3). <https://niti.gov.in/sites/default/files/2023-02/National_MPI_India-11242021_0.pdf>
- NITI Aayog and UNDP (2023). National Multidimensional Poverty Index: A Progress Review 2023 (district estimates for 2015-16 and 2019-21). <https://www.niti.gov.in/sites/default/files/2023-08/India-National-Multidimentional-Poverty-Index-2023.pdf>

## 4. Panchayat Advancement Index

The Ministry of Panchayati Raj scores every gram panchayat on 435 local indicators grouped into the nine themes of the Localised Sustainable Development Goals. MapTheGap uses only this source at panchayat level.

**Rule.** District values are the average score (0-100) of all scored gram panchayats in the district. Each theme is graded with the ministry's own bands: Achiever 90+, Front Runner 75 to 90, Performer 60 to 75, Aspirant 40 to 60, Beginner below 40. A theme is also compared with the median district in the state and in India, and with the district's own score in the previous round.

Themes: Poverty-free and enhanced livelihoods; Healthy panchayat; Child-friendly panchayat; Water-sufficient panchayat; Clean and green panchayat; Self-sufficient infrastructure; Socially just and secure; Good governance; Women-friendly panchayat.

PAI data are entered by gram panchayats and validated by states; the ministry notes that some states' data were not validated in the first round. Averages hide spread, so the Panchayats page shows every GP.

**Sources**

- Ministry of Panchayati Raj (2025). Panchayat Advancement Index baseline report 2022-23 (PIB release, 9 April 2025): 435 local indicators, 9 LSDG themes, grades A+ to D. <https://pib.gov.in/PressReleasePage.aspx?PRID=2120448>

## 5. Theory of change

A theory of change sets out how a programme is meant to work: inputs (facilities and staff) make possible outputs (services that reach people), which should lead to outcomes (changed behaviour and use) and, in time, impact (better lives). NITI Aayog's Output-Outcome Monitoring Framework tracks every centrally sponsored scheme this way. Reading the chain for a place shows where it breaks.

**Rule.** Each link is coloured by the place's rank among its peers (worst fifth red, next fifth amber, best two-fifths green). The chain is then read with three rules. Inputs weak: a supply gap, so facilities and staff come first. Inputs fine but outputs weak: services are not reaching people, so look at staffing, outreach, demand and last-mile delivery. Outputs fine but impact weak: coverage is not turning into results, so look at quality, intensity and the other causes in the binding-constraints tree.

### Mother and child nutrition (Mission Poshan 2.0, NHM (RMNCH+A), Anaemia Mukt Bharat)

- **Inputs:** Anganwadi centres (Villages with an anganwadi centre); Health sub-centres (Villages with a health sub-centre); Primary health centres (Villages with a primary health centre)
- **Outputs:** 4+ antenatal visits (Mothers with 4+ antenatal visits); Iron folic acid 100+ days (Mothers who took iron folic acid for 100+ days); Full immunisation (Children 12-23 months fully vaccinated); Vitamin A (Children 9-35 months with vitamin A in last 6 months)
- **Outcomes:** Early breastfeeding (Children breastfed within one hour of birth); Exclusive breastfeeding (Children under 6 months exclusively breastfed); Adequate child diet (Children 6-23 months with an adequate diet); Institutional births (Institutional births)
- **Impact:** Stunting (Stunted children under 5); Wasting (Wasted children under 5); Child anaemia (Anaemic children 6-59 months); Anaemia in pregnancy (Pregnant women who are anaemic)

### School education (Samagra Shiksha, NIPUN Bharat, PM POSHAN)

- **Inputs:** Primary schools (Primary schools per 10,000 rural people); Secondary schools (Secondary schools per 10,000 rural people); Villages with a high school (Villages with a high school)
- **Outputs:** Pre-primary at age 5 (Children age 5 who attended pre-primary school); Children out of school (Children not attending school, per 1,000 people)
- **Outcomes:** Girls ever in school (Females 6+ who ever attended school); Women with 10+ years of school (Women 15-49 with 10+ years of schooling)
- **Impact:** Literacy (Literacy rate (age 7+)); Female literacy (Female literacy rate (age 7+)); Women literate (NFHS) (Women 15-49 who are literate)

### Rural livelihoods (DAY-NRLM, MGNREGA, PMGSY, PMKSY)

- **Inputs:** All-weather roads (Villages connected by an all-weather road); Banks (Villages with a bank); Markets (mandi) (Villages with a mandi or regulated market); Irrigation (Irrigated share of net sown area)
- **Outputs:** Households in SHGs (Households in women's self-help groups); SHGs with bank loans (Self-help groups that have taken a bank loan); Drip or sprinkler (Farmers using drip or sprinkler irrigation)
- **Outcomes:** Non-farm households (Households mainly in non-farm activity); Women's work (Female work participation rate); Farm labourers (Main workers who are farm labourers)
- **Impact:** Rural poverty (Rural poverty rate); Consumption per person (Rural consumption per person (Rs per year))

### Water, sanitation and clean energy (Jal Jeevan Mission, Swachh Bharat Mission (G), PM Ujjwala Yojana)

- **Inputs:** Villages with piped water (Villages fully covered by piped water); Villages with power (Villages with electricity for domestic use)
- **Outputs:** Improved water source (Population using an improved drinking-water source); Improved sanitation (Population using improved sanitation); Clean cooking fuel (Households using clean cooking fuel)
- **Outcomes:** Households with electricity (Population in households with electricity)
- **Impact:** Wasting (Wasted children under 5); Stunting (Stunted children under 5)

Inputs and outputs come from different sources and years from the outcomes. The chain shows where to look, not proof that one link caused another.

**Sources**

- NITI Aayog DMEO. Output-Outcome Monitoring Framework for centrally sponsored schemes. <https://dmeo.gov.in>
- W.K. Kellogg Foundation (2004). Logic Model Development Guide.
- Ministry of Health and Family Welfare (2013). A Strategic Approach to Reproductive, Maternal, Newborn, Child and Adolescent Health (RMNCH+A): the continuum of care across life stages. <https://nhm.gov.in>
- UNICEF (2021). UNICEF Conceptual Framework on the Determinants of Maternal and Child Nutrition. <https://www.unicef.org/documents/conceptual-framework-nutrition>

## 6. Life-cycle view

India's RMNCH+A strategy treats health as a continuum of care: a gap at one stage of life carries into the next (an anaemic mother, a low-weight baby, a stunted child who learns less, a young woman who marries early). This view orders indicators from pregnancy to working age so you can see where in life people here fall behind.

**Rule.** Each indicator is ranked among peers. A stage card takes the colour of its weakest indicator (worst fifth red, next fifth amber), and shows how many of its indicators are in the bottom two-fifths.

- **Pregnancy and birth:** Mothers with an antenatal check-up in the first trimester; Mothers with 4+ antenatal visits; Mothers who took iron folic acid for 100+ days; Pregnant women who are anaemic; Institutional births; Sex ratio at birth, last five years
- **Infancy (0-2):** Children breastfed within one hour of birth; Children under 6 months exclusively breastfed; Children 6-23 months with an adequate diet; Children 12-23 months fully vaccinated
- **Early childhood (0-5):** Stunted children under 5; Wasted children under 5; Underweight children under 5; Anaemic children 6-59 months; Children age 5 who attended pre-primary school; Villages with an anganwadi centre
- **School age (6-17):** Females 6+ who ever attended school; Children not attending school, per 1,000 people; Primary schools per 10,000 rural people; Secondary schools per 10,000 rural people; Villages with a high school
- **Adolescence and youth:** Women 20-24 married before 18; Girls 15-19 already mothers or pregnant; Women 15-24 using hygienic menstrual protection; Women 15-49 with 10+ years of schooling
- **Working age:** Work participation rate; Female work participation rate; Main workers in farming (cultivators and farm labourers); Households mainly in non-farm activity; Non-farm jobs per 1,000 people; Rural poverty rate
- **Adults and chronic disease:** Women 15+ with high blood pressure or on medicine; Men 15+ with high blood pressure or on medicine; Women 15+ with high blood sugar or on medicine; Men 15+ with high blood sugar or on medicine; Women 30-49 ever screened for cervical cancer; Women 15+ who use tobacco; Men 15+ who use tobacco

Indicators come from different years. Old age is not shown because the sources used here have no district indicator for it.

**Sources**

- Ministry of Health and Family Welfare (2013). A Strategic Approach to Reproductive, Maternal, Newborn, Child and Adolescent Health (RMNCH+A): the continuum of care across life stages. <https://nhm.gov.in>
- Black, R.E. et al. (2013). Maternal and child undernutrition and overweight in low-income and middle-income countries. The Lancet 382(9890): 427-451. <https://doi.org/10.1016/S0140-6736(13)60937-X>

## 7. Structural change and complexity

Economies grow as workers move from low-productivity farming into manufacturing and services (Lewis; McMillan and Rodrik), and as places learn to make more, and more complex, things (Hidalgo and Hausmann). This view tracks that shift over 30 years and shows what the place is relatively specialised in.

**Rule.** Trend charts compare the place with the median district in India (or the median block in the state). Specialisation is the place's value divided by the median place's value; above 1 means more than usual. The pace of change compares the place's change between the first and latest rounds with the median place's change over the same years.

- **Moving out of farming** (Main workers in farming (cultivators and farm labourers)): Share of main workers in farming. A falling share is the core of structural change.
- **Non-farm jobs** (Non-farm jobs per 1,000 people): Jobs in non-farm establishments per 1,000 people (Economic Census).
- **Manufacturing share** (Manufacturing share of non-farm jobs): Manufacturing is where productivity gains have historically come from.
- **Firms beyond self-employment** (Hired workers as share of non-farm jobs): Hired workers as a share of non-farm jobs: a sign of firms that grow.
- **Night-time light** (Night-time light per km² (VIIRS)): A satellite proxy for economic activity, available every year.

Specialisation: Manufacturing jobs per 1,000 people; Services jobs per 1,000 people; Non-farm establishments per 1,000 people; Women's share of non-farm workers.

*Data gap: True economic complexity needs jobs or exports by detailed product or industry. The Economic Census industry codes, Udyam MSME registrations and DGCI&S district exports are not in this site's data, so this view uses broad sector shares instead.*

The Economic Census stops in 2013 and the Population Census in 2011. Night-time lights are the only yearly series. Use the latest PLFS state figures for current employment.

**Sources**

- Lewis, W.A. (1954). Economic development with unlimited supplies of labour. The Manchester School 22(2): 139-191. <https://doi.org/10.1111/j.1467-9957.1954.tb00021.x>
- McMillan, M. and Rodrik, D. (2011). Globalization, structural change and productivity growth. NBER Working Paper 17143. <https://www.nber.org/papers/w17143>
- Hidalgo, C. and Hausmann, R. (2009). The building blocks of economic complexity. PNAS 106(26): 10570-10575. <https://doi.org/10.1073/pnas.0900943106>

## 8. Peer gaps and similar places

Peer gaps rank a place against all districts in India (or all blocks in its state): worst fifth when at least 80% of peers do better; below most at 60%; best fifth at 20% or less.

Similar places: the 10 nearest districts in India (or blocks in the same state) by standardised (z-score) Euclidean distance on log population (2011), urban share, SC share and ST share (2011), forest share of village land (2011) and log night-time light per km² (latest VIIRS). At least four features must be present.

## Solutions library

Evidence ratings:

- **strong**: Strong: randomised or well-identified studies in India find a clear effect
- **moderate**: Moderate: good studies find an effect, but in few places or on related outcomes
- **mixed**: Mixed: studies disagree, or the programme raised coverage without improving the outcome
- **limited**: Limited: no rigorous impact evaluation found; recommended by government guidance

### Deliver the proven nutrition package through anganwadis and ASHAs (Nutrition; evidence: strong)

Counselling on breastfeeding and complementary feeding, growth monitoring, supplementary nutrition, iron and vitamin A, and treatment of severe acute malnutrition, at high coverage.

Schemes: Mission Saksham Anganwadi and Poshan 2.0 (Ministry of Women and Child Development); Poshan Tracker (Ministry of Women and Child Development).

Addresses: Stunted children under 5; Wasted children under 5; Underweight children under 5; Children 6-23 months with an adequate diet; Children breastfed within one hour of birth; Children under 6 months exclusively breastfed; Villages with an anganwadi centre. Branches: h_diet, h_srv, e_ready. CSR Schedule VII: i.

- Ten nutrition-specific interventions scaled to 90% coverage would cut stunting by about 20% and severe wasting deaths by 60% in the 34 highest-burden countries, including India. The rest of the gap needs nutrition-sensitive action (water, sanitation, women's schooling, poverty). *34 countries (modelling from trials); Systematic review and modelling.* Bhutta, Z.A. et al. (2013). Evidence-based interventions for improvement of maternal and child nutrition: what can be done and at what cost? The Lancet 382: 452-477. <https://doi.org/10.1016/S0140-6736(13)60996-4>

Read with care: Effects depend on coverage and quality of counselling, not only on food distribution.

### Iron supplementation and testing (Anaemia Mukt Bharat 6x6x6) (Nutrition; evidence: moderate)

Weekly iron and folic acid for adolescents and women, daily IFA in pregnancy, deworming, testing and treatment, and fortified foods.

Schemes: Anaemia Mukt Bharat (Ministry of Health and Family Welfare).

Addresses: Anaemic children 6-59 months; Anaemic women 15-49; Pregnant women who are anaemic; Mothers who took iron folic acid for 100+ days. Branches: h_srv, h_mom. CSR Schedule VII: i.

- Intermittent (weekly) iron supplementation reduces anaemia in menstruating women and adolescent girls. *Trials in several countries; Cochrane systematic review.* Fernández-Gaxiola, A.C. and De-Regil, L.M. (2019). Intermittent iron supplementation for reducing anaemia and its associated impairments in adolescent and adult menstruating women. Cochrane Database of Systematic Reviews. <https://doi.org/10.1002/14651858.CD009218.pub3>
- Double-fortified salt sold through local shops had low take-up and no significant effect on anaemia overall; effects appeared only in some subgroups. *Bihar; Two randomised trials.* Banerjee, A., Barnhardt, S. and Duflo, E. (2018). Can iron-fortified salt control anemia? Evidence from two experiments in rural Bihar. Journal of Development Economics 133: 127-146.

Read with care: Supplements work when taken; adherence and supply are the usual weak links.

### Reliable immunisation camps, reminders and small incentives (Health; evidence: strong)

Fixed, predictable immunisation days with staff present, tracking of every child (U-WIN), catch-up drives, and small non-cash incentives for completing the schedule.

Schemes: Universal Immunisation Programme and Mission Indradhanush (Ministry of Health and Family Welfare).

Addresses: Children 12-23 months fully vaccinated; Children 9-35 months with vitamin A in last 6 months. Branches: h_dis. CSR Schedule VII: i.

- Reliable monthly camps raised full immunisation from 6% to 18%; adding a kilo of lentils per dose and plates for completion raised it to 39%, and lowered the cost per child immunised. *Udaipur, Rajasthan; Cluster-randomised trial.* Banerjee, A.V., Duflo, E., Glennerster, R. and Kothari, D. (2010). Improving immunisation coverage in rural India: clustered randomised controlled evaluation of immunisation campaigns with and without incentives. BMJ 340: c2220. <https://doi.org/10.1136/bmj.c2220>

### Cash support and free transport for facility births (Health; evidence: mixed)

Conditional cash for giving birth in a facility, free delivery, drugs, diagnostics and transport, with ASHA escort.

Schemes: Janani Suraksha Yojana (Ministry of Health and Family Welfare); Janani Shishu Suraksha Karyakram (Ministry of Health and Family Welfare); PM Surakshit Matritva Abhiyan (Ministry of Health and Family Welfare).

Addresses: Institutional births; Births attended by skilled health personnel; Out-of-pocket cost per delivery in a public facility; Mothers with 4+ antenatal visits. Branches: h_srv, h_fin. CSR Schedule VII: i.

- JSY increased antenatal care and births in health facilities, and was associated with fewer perinatal and neonatal deaths. *India, district surveys; Matched and difference-in-differences analysis.* Lim, S.S. et al. (2010). India's Janani Suraksha Yojana, a conditional cash transfer programme to increase births in health facilities: an impact evaluation. The Lancet 375: 2009-2023. <https://doi.org/10.1016/S0140-6736(10)60547-1>
- JSY raised facility births substantially, but the study found no clear fall in neonatal mortality: getting women to facilities is not enough if care quality is low. *India; Quasi-experimental.* Powell-Jackson, T., Mazumdar, S. and Mills, A. (2015). Financial incentives in health: new evidence from India's Janani Suraksha Yojana. Journal of Health Economics 43: 154-169.

Read with care: Raises coverage reliably; the health gains depend on quality of care at the facility.

### Home visits for newborn care by community health workers (Health; evidence: strong)

ASHAs visit mothers and newborns at home in the first weeks to support breastfeeding, warmth and hygiene, and to spot and refer sick babies.

Schemes: Home-Based Newborn Care and Home-Based Young Child care (NHM) (Ministry of Health and Family Welfare).

Addresses: Mothers with postnatal care within 2 days; Children breastfed within one hour of birth; Children under 6 months exclusively breastfed. Branches: h_srv, h_diet. CSR Schedule VII: i.

- Home-based newborn care with sepsis management cut neonatal mortality by about 62%. *Gadchiroli, Maharashtra; Controlled field trial.* Bang, A.T. et al. (1999). Effect of home-based neonatal care and management of sepsis on neonatal mortality: field trial in rural India. The Lancet 354: 1955-1961. <https://doi.org/10.1016/S0140-6736(99)03046-9>
- Community behaviour-change for newborn care reduced neonatal mortality by about 54%. *Shivgarh, Uttar Pradesh; Cluster-randomised trial.* Kumar, V. et al. (2008). Effect of community-based behaviour change management on neonatal mortality in Shivgarh, Uttar Pradesh, India. The Lancet 372: 1151-1162. <https://doi.org/10.1016/S0140-6736(08)61483-X>

### Participatory learning with women's groups (Health; evidence: strong)

Facilitated monthly women's group meetings that identify and solve maternal and newborn health problems; recommended by WHO and run through ASHAs and SHGs.

Schemes: Participatory Learning and Action with ASHAs (NHM) (Ministry of Health and Family Welfare); DAY-NRLM health and nutrition interventions (Ministry of Rural Development).

Addresses: Institutional births; Children breastfed within one hour of birth; Mothers with postnatal care within 2 days; Mothers with 4+ antenatal visits. Branches: h_srv, h_mom, w_coll. CSR Schedule VII: i, iii.

- Women's group meetings cut neonatal mortality by 32% over three years and reduced moderate maternal depression. *Jharkhand and Odisha; Cluster-randomised trial.* Tripathy, P. et al. (2010). Effect of a participatory intervention with women's groups on birth outcomes and maternal depression in Jharkhand and Orissa, India: a cluster-randomised controlled trial. The Lancet 375: 1182-1192. <https://doi.org/10.1016/S0140-6736(09)62042-0>

### Health insurance enrolment, with attention to out-of-pocket costs (Health; evidence: mixed)

Enrol eligible families in PM-JAY and track out-of-pocket spending, especially on medicines and outpatient care, which insurance does not cover.

Schemes: Ayushman Bharat PM-JAY (National Health Authority).

Addresses: Households with health insurance; Out-of-pocket cost per delivery in a public facility. Branches: h_fin. CSR Schedule VII: i.

- RSBY, PM-JAY's predecessor, did not reduce households' out-of-pocket health spending. *India (NSS data); Difference-in-differences.* Karan, A., Yip, W. and Mahal, A. (2017). Extending health insurance to the poor in India: an impact evaluation of Rashtriya Swasthya Bima Yojana on out of pocket spending for healthcare. Social Science and Medicine 181: 83-92.
- Free insurance raised use of hospital care but did not measurably improve health. *Karnataka; Randomised trial.* Malani, A. et al. (2021). Effect of health insurance in India: a randomized controlled trial. NBER Working Paper 29576. <https://www.nber.org/papers/w29576>

Read with care: Insurance protects against catastrophic hospital bills; it does not by itself improve health or cut everyday costs.

### Toilets plus sustained behaviour change (Infrastructure; evidence: mixed)

Household toilets with follow-up on use, faecal sludge management and ODF Plus, rather than construction alone.

Schemes: Swachh Bharat Mission (Grameen) Phase II (Ministry of Jal Shakti).

Addresses: Population using improved sanitation. Branches: h_wash. CSR Schedule VII: i, x.

- The Total Sanitation Campaign raised latrine coverage modestly and had no measurable effect on child diarrhoea or growth. *Madhya Pradesh; Cluster-randomised trial.* Patil, S.R. et al. (2014). The effect of India's Total Sanitation Campaign on defecation behaviors and child health in rural Madhya Pradesh. PLoS Medicine 11(8): e1001709. <https://doi.org/10.1371/journal.pmed.1001709>
- Latrine construction raised coverage but use stayed incomplete and there was no effect on diarrhoea or child weight. *Odisha; Cluster-randomised trial.* Clasen, T. et al. (2014). Effectiveness of a rural sanitation programme on diarrhoea, soil-transmitted helminth infection, and child malnutrition in Odisha, India. The Lancet Global Health 2(11): e645-e653. <https://doi.org/10.1016/S2214-109X(14)70307-9>

Read with care: Health gains need most of the community to use toilets; coverage alone is not enough.

### Functional household tap connections (Infrastructure; evidence: limited)

Piped water to every household with village water committees managing operation, testing and maintenance.

Schemes: Jal Jeevan Mission (Ministry of Jal Shakti).

Addresses: Population using an improved drinking-water source; Villages fully covered by piped water. Branches: h_wash, w_care. CSR Schedule VII: i, x.

- No rigorous impact evaluation found.

Read with care: No rigorous impact evaluation of JJM found. Water quality and daily supply hours matter as much as the connection.

### LPG connections plus support for refills (Infrastructure; evidence: mixed)

Clean cooking connections with help to keep using them: refill subsidies, nearby distributors and smaller cylinders.

Schemes: PM Ujjwala Yojana (Ministry of Petroleum and Natural Gas).

Addresses: Households using clean cooking fuel. Branches: h_wash, w_care. CSR Schedule VII: i, iv.

- Improved cookstoves reduced smoke exposure in the first year, but households stopped using and maintaining them, and there were no lasting health benefits. *Odisha; Randomised trial.* Hanna, R., Duflo, E. and Greenstone, M. (2016). Up in smoke: the influence of household behavior on the long-run impact of improved cooking stoves. American Economic Journal: Economic Policy 8(1): 80-114. <https://doi.org/10.1257/pol.20140008>

Read with care: Sustained use, not the connection, drives the benefit.

### Teaching at the Right Level and remedial learning (Education; evidence: strong)

Group children by learning level, not grade, for short daily sessions on basic reading and maths, led by teachers or volunteers.

Schemes: NIPUN Bharat (Foundational Literacy and Numeracy Mission) (Ministry of Education); Samagra Shiksha (Ministry of Education).

Addresses: Literacy rate (age 7+); Female literacy rate (age 7+); Women 15-49 who are literate. Branches: e_qual, e_learn. CSR Schedule VII: ii.

- A remedial education programme raised test scores by 0.14 SD in year one and 0.28 SD in year two; computer-assisted maths raised maths scores by 0.47 SD. *Vadodara and Mumbai; Randomised trials.* Banerjee, A., Cole, S., Duflo, E. and Linden, L. (2007). Remedying education: evidence from two randomized experiments in India. Quarterly Journal of Economics 122(3): 1235-1264. <https://doi.org/10.1162/qjec.122.3.1235>
- Teaching at the Right Level, scaled through government schools and camps, produced large learning gains when time was set aside for it. *Bihar, Haryana, Uttar Pradesh, Uttarakhand; Series of randomised trials.* Banerjee, A. et al. (2017). From proof of concept to scalable policies: challenges and solutions, with an application. Journal of Economic Perspectives 31(4): 73-102. <https://doi.org/10.1257/jep.31.4.73>

### Personalised adaptive learning software (Education; evidence: moderate)

After-school or in-school software that adapts to each child's level.

Schemes: PM eVIDYA and DIKSHA (Ministry of Education).

Addresses: Literacy rate (age 7+); Women 15-49 with 10+ years of schooling. Branches: e_qual. CSR Schedule VII: ii.

- Mindspark centres raised maths scores by 0.37 SD and Hindi by 0.23 SD in under five months. *Delhi; Randomised trial.* Muralidharan, K., Singh, A. and Ganimian, A.J. (2019). Disrupting education? Experimental evidence on technology-aided instruction in India. American Economic Review 109(4): 1426-1460. <https://doi.org/10.1257/aer.20171112>

Read with care: Tested in after-school centres with supervision; results for unsupervised apps are weaker.

### Bicycles and transport for girls' secondary schooling (Education; evidence: strong)

Give girls a bicycle or safe transport on reaching secondary school.

Schemes: State bicycle schemes (for example Bihar Mukhyamantri Balika Cycle Yojana) (State governments); Samagra Shiksha transport allowance (Ministry of Education).

Addresses: Women 15-49 with 10+ years of schooling; Females 6+ who ever attended school; Female literacy rate (age 7+); Secondary schools per 10,000 rural people; Villages with public transport. Branches: e_reach, e_girls, w_skill. CSR Schedule VII: ii, iii.

- Bihar's cycle programme raised girls' age-appropriate secondary enrolment by 32% and cut the gender gap by 40%, with larger effects for villages far from a school. *Bihar; Triple-difference.* Muralidharan, K. and Prakash, N. (2017). Cycling to school: increasing secondary school enrollment for girls in India. American Economic Journal: Applied Economics 9(3): 321-350. <https://doi.org/10.1257/app.20160004>

### School meals (Education; evidence: moderate)

Hot cooked meals in government schools, with attention to quality and regular supply.

Schemes: PM POSHAN (Ministry of Education).

Addresses: Children not attending school, per 1,000 people; Stunted children under 5; Underweight children under 5. Branches: e_dem, h_food. CSR Schedule VII: i, ii.

- The midday meal offset the effect of drought on children's growth. *Andhra Pradesh; Panel study (Young Lives).* Singh, A., Park, A. and Dercon, S. (2014). School meals as a safety net: an evaluation of the Midday Meal Scheme in India. Economic Development and Cultural Change 62(2): 275-306.
- Longer exposure to school meals raised children's test scores. *India (ASER data); Difference-in-differences.* Chakraborty, T. and Jayaraman, R. (2019). School feeding and learning achievement: evidence from India's midday meal program. Journal of Development Economics 139: 249-265.

### Women's self-help groups with bank credit (Jobs and livelihoods; evidence: moderate)

Form and federate women's SHGs, link them to bank loans, and build livelihoods around them.

Schemes: DAY-NRLM and Lakhpati Didi (Ministry of Rural Development).

Addresses: Households in women's self-help groups; Self-help groups that have taken a bank loan; Female work participation rate; Rural poverty rate; Villages with a bank. Branches: g_fin_local, w_coll, h_food. CSR Schedule VII: ii, iii, x.

- Bihar's JEEViKA SHG programme cut reliance on high-cost moneylender debt and lowered interest costs. *Bihar; Quasi-experimental (phased roll-out).* Hoffmann, V., Rao, V., Surendra, V. and Datta, U. (2021). Relief from usury: impact of a self-help group lending program in rural India. Journal of Development Economics 148: 102567. <https://documents1.worldbank.org/curated/en/619581491240135589/pdf/WPS8021.pdf>
- Opening microfinance branches raised business investment for some, but did not raise average consumption, health, schooling or women's empowerment within three years. *Hyderabad; Randomised trial.* Banerjee, A., Duflo, E., Glennerster, R. and Kinnan, C. (2015). The miracle of microfinance? Evidence from a randomized evaluation. American Economic Journal: Applied Economics 7(1): 22-53. <https://doi.org/10.1257/app.20130533>

Read with care: Credit lowers the cost of debt; on its own it rarely lifts incomes much.

### Graduation programmes for the ultra-poor (Jobs and livelihoods; evidence: strong)

A productive asset (often livestock), a short consumption stipend, training, savings and regular coaching for the poorest households.

Schemes: DAY-NRLM ultra-poor strategies (for example Bihar's Satat Jeevikoparjan Yojana) (Ministry of Rural Development and states).

Addresses: Rural poverty rate; Rural consumption per person (Rs per year). Branches: h_food. CSR Schedule VII: i, ii, x.

- Across six countries including India, the graduation approach raised consumption, assets and food security, with effects lasting a year after support ended. *Six countries including West Bengal, India; Randomised trials.* Banerjee, A. et al. (2015). A multifaceted program causes lasting progress for the very poor: evidence from six countries. Science 348(6236): 1260799. <https://doi.org/10.1126/science.1260799>

### Make MGNREGA work on time, with women's own accounts (Jobs and livelihoods; evidence: strong)

Timely work and wage payments, biometric smartcards or direct transfers, and wages paid into women's own bank accounts.

Schemes: Mahatma Gandhi NREGA (Ministry of Rural Development); PM Jan Dhan Yojana (Department of Financial Services).

Addresses: Work participation rate; Female work participation rate; Rural poverty rate; Main workers who are farm labourers. Branches: w_coll, e_dem, h_food. CSR Schedule VII: i, iii, x.

- Better payment systems (smartcards) raised low-income households' earnings by 13%, mostly through higher market wages and private employment. *Andhra Pradesh; Randomised trial at scale.* Muralidharan, K., Niehaus, P. and Sukhtankar, S. (2023). General equilibrium effects of (improving) public employment programs: experimental evidence from India. Econometrica 91(4): 1261-1295. <https://doi.org/10.3982/ECTA18181>
- Paying MGNREGA wages into women's own accounts, with training, increased women's paid work and shifted norms about women working. *Madhya Pradesh; Randomised trial.* Field, E., Pande, R., Rigol, N., Schaner, S. and Troyer Moore, C. (2021). On her own account: how strengthening women's financial control impacts labor supply and gender norms. American Economic Review 111(7): 2342-2375. <https://doi.org/10.1257/aer.20200705>
- The employment guarantee raised private-sector casual wages. *India; Difference-in-differences.* Imbert, C. and Papp, J. (2015). Labor market effects of social programs: evidence from India's employment guarantee. American Economic Journal: Applied Economics 7(2): 233-263. <https://doi.org/10.1257/app.20130401>

### Bring job recruitment and information to villages (Jobs and livelihoods; evidence: moderate)

Placement-linked training and recruiter visits that show young women and their families what jobs exist.

Schemes: DDU-GKY (Ministry of Rural Development); PM Kaushal Vikas Yojana (Ministry of Skill Development and Entrepreneurship).

Addresses: Female work participation rate; Women as share of non-farm workers; Women 20-24 married before 18; Girls 15-19 already mothers or pregnant. Branches: w_jobs, w_fert, w_skill. CSR Schedule VII: ii, iii.

- Recruiting services for business-process jobs in villages raised young women's employment and schooling, and delayed marriage and childbearing. *Delhi region villages; Randomised trial.* Jensen, R. (2012). Do labor market opportunities affect young women's work and family decisions? Experimental evidence from India. Quarterly Journal of Economics 127(2): 753-792. <https://doi.org/10.1093/qje/qjs002>

Read with care: No rigorous impact evaluation of DDU-GKY or PMKVY placements found; the evidence is for job information, not training alone.

### Business training and finance for women entrepreneurs (Industry and enterprise; evidence: moderate)

Business training, mentoring and credit for women, delivered with peers.

Schemes: Stand-Up India (Department of Financial Services); PM Mudra Yojana (Department of Financial Services).

Addresses: Establishments owned by women; Women as share of non-farm workers; Self-help groups that have taken a bank loan. Branches: w_coll, w_gender. CSR Schedule VII: ii, iii.

- Business training raised borrowing and business income for women from less restrictive social groups, and had no effect for women facing stronger norms; attending with a friend helped. *Ahmedabad; Randomised trial.* Field, E., Jayachandran, S. and Pande, R. (2010). Do traditional institutions constrain female entrepreneurship? A field experiment on business training in India. American Economic Review 100(2): 125-129. <https://doi.org/10.1257/aer.100.2.125>

### Bank branches and correspondents in unbanked villages (Infrastructure; evidence: moderate)

Bank branches, banking correspondents and accounts for every household.

Schemes: PM Jan Dhan Yojana (Department of Financial Services).

Addresses: Villages with a bank; Villages with an ATM. Branches: g_fin_local. CSR Schedule VII: x.

- Opening bank branches in unbanked rural areas reduced rural poverty in India between 1977 and 1990. *India; Policy rule discontinuity.* Burgess, R. and Pande, R. (2005). Do rural banks matter? Evidence from the Indian social banking experiment. American Economic Review 95(3): 780-795. <https://doi.org/10.1257/0002828054201242>

### All-weather rural roads (Infrastructure; evidence: mixed)

Connect habitations with all-weather roads and add public transport.

Schemes: PM Gram Sadak Yojana (Ministry of Rural Development).

Addresses: Villages connected by an all-weather road; Villages with public transport. Branches: g_inf, e_reach, w_mob. CSR Schedule VII: x.

- New PMGSY roads moved about 10% of workers out of farming, but did not raise consumption, assets or farm output within a few years. *India (11,000+ villages); Regression discontinuity.* Asher, S. and Novosad, P. (2020). Rural roads and local economic development. American Economic Review 110(3): 797-823. <https://doi.org/10.1257/aer.20180268>

Read with care: Roads help people reach jobs elsewhere; they do not on their own create local jobs.

### Household electricity with reliable supply (Infrastructure; evidence: mixed)

Connect households and improve hours and quality of supply.

Schemes: Revamped Distribution Sector Scheme (Ministry of Power).

Addresses: Population in households with electricity; Villages with electricity for domestic use. Branches: g_inf. CSR Schedule VII: x, iv.

- Village electrification under RGGVY had at most small effects on jobs, assets and consumption in the medium run. *India; Regression discontinuity.* Burlig, F. and Preonas, L. (2024). Out of the darkness and into the light? Development effects of rural electrification. Journal of Political Economy. <https://doi.org/10.1086/730204>

Read with care: Connection alone is not enough; reliability and complementary investment matter.

### Irrigation and groundwater access (Agriculture and livestock; evidence: moderate)

Expand irrigation, with water-saving drip and sprinkler systems where groundwater is falling.

Schemes: PM Krishi Sinchayee Yojana (Per Drop More Crop) (Ministry of Agriculture and Farmers Welfare and Ministry of Jal Shakti).

Addresses: Irrigated share of net sown area; Irrigated share of village farmland (2011); Farmers using drip or sprinkler irrigation. Branches: g_geo. CSR Schedule VII: iv, x.

- Losing access to groundwater raised rural poverty and conflict; access to irrigation is a strong protection against poverty. *India; Natural experiment (aquifer depth).* Sekhri, S. (2014). Wells, water, and welfare: the impact of access to groundwater on rural poverty and conflict. American Economic Journal: Applied Economics 6(3): 76-102. <https://doi.org/10.1257/app.6.3.76>

Read with care: Where aquifers are over-drawn, more pumping is not a solution.

### Phone-based farm advice (Agriculture and livestock; evidence: moderate)

Timely, local advice to farmers by phone, alongside soil testing.

Schemes: Kisan Call Centres and Soil Health Card (Ministry of Agriculture and Farmers Welfare).

Addresses: Villages with a soil testing centre; Irrigated share of net sown area. Branches: g_geo, g_mkt. CSR Schedule VII: x.

- A phone-based advisory service changed farmers' practices and input choices, and the advice spread to neighbours. *Gujarat; Randomised trial.* Cole, S.A. and Fernando, A.N. (2021). 'Mobile'izing agricultural advice: technology adoption, diffusion and sustainability. Economic Journal 131(633): 192-219.

### Market access and price information for farmers (Agriculture and livestock; evidence: mixed)

Regulated markets, storage and online trading so farmers can sell beyond the local trader.

Schemes: e-NAM (Ministry of Agriculture and Farmers Welfare); Agriculture Infrastructure Fund (Ministry of Agriculture and Farmers Welfare).

Addresses: Villages with a mandi or regulated market; Villages with a weekly haat; Villages with a food storage warehouse; Villages on a milk collection route. Branches: g_mkt. CSR Schedule VII: x.

- Giving potato farmers price information did not raise the prices they got from local middlemen, who kept high margins. *West Bengal; Randomised trial.* Mitra, S., Mookherjee, D., Torero, M. and Visaria, S. (2018). Asymmetric information and middleman margins: an experiment with Indian potato farmers. Review of Economics and Statistics 100(1): 1-13.

Read with care: Information alone does not help if farmers cannot reach other buyers.

### Let small firms grow (Industry and enterprise; evidence: limited)

Formalise and finance small manufacturers, and remove rules that keep firms small.

Schemes: PMEGP (Ministry of MSME); One District One Product (Department for Promotion of Industry and Internal Trade); PM Vishwakarma (Ministry of MSME).

Addresses: Non-farm jobs per 1,000 people; Manufacturing jobs per 1,000 people; Manufacturing share of non-farm jobs; Hired workers as share of non-farm jobs; Non-farm establishments per 1,000 people. Branches: g_mkt, w_jobs. CSR Schedule VII: ii.

- Ending the reservation of products for small firms raised employment, output and investment in the affected industries, mostly through larger firms growing. *India; Policy change across products.* Martin, L.A., Nataraj, S. and Harrison, A.E. (2017). In with the big, out with the small: removing small-scale reservations in India. American Economic Review 107(2): 354-386. <https://doi.org/10.1257/aer.20141335>

Read with care: No rigorous impact evaluation of PMEGP or ODOP found. The evidence points to letting firms grow, not to subsidising more tiny firms.

### Women's leadership in panchayats (Panchayats; evidence: strong)

Support elected women sarpanches and gram sabha participation by women; women-friendly panchayat planning.

Schemes: Rashtriya Gram Swaraj Abhiyan and Panchayat Development Plans (Ministry of Panchayati Raj).

Addresses: PAI theme 9: women-friendly panchayat; PAI theme 4: water-sufficient panchayat; PAI theme 8: good governance. Branches: w_pan, g_gov, h_gov. CSR Schedule VII: iii, x.

- Panchayats reserved for women leaders invested more in drinking water and roads, the goods women had asked for. *West Bengal and Rajasthan; Randomised reservation.* Chattopadhyay, R. and Duflo, E. (2004). Women as policy makers: evidence from a randomized policy experiment in India. Econometrica 72(5): 1409-1443. <https://doi.org/10.1111/j.1468-0262.2004.00539.x>
- Exposure to women leaders raised parents' and girls' aspirations and closed the gender gap in girls' schooling. *West Bengal; Randomised reservation.* Beaman, L., Duflo, E., Pande, R. and Topalova, P. (2012). Female leadership raises aspirations and educational attainment for girls: a policy experiment in India. Science 335(6068): 582-586. <https://doi.org/10.1126/science.1212382>

### Keep girls in school to delay marriage (Health; evidence: limited)

Enforce the Prohibition of Child Marriage Act, keep girls in secondary school, and link them to jobs.

Schemes: Beti Bachao Beti Padhao and Mission Shakti (Ministry of Women and Child Development).

Addresses: Women 20-24 married before 18; Girls 15-19 already mothers or pregnant; Child sex ratio, age 0-6 (girls per 1,000 boys); Sex ratio at birth, last five years. Branches: w_fert, e_dem, h_mom, w_gender. CSR Schedule VII: iii.

- No rigorous impact evaluation found.

Read with care: No rigorous impact evaluation of BBBP found. Programmes that keep girls in school (cycles) and show them job prospects (village recruitment) have the best Indian evidence; see those cards.
