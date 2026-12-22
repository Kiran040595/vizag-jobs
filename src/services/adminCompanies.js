import { supabase } from '../lib/supabaseClient.js';
import { fetchJobs } from './jobs.js';
import { filterProcessedJobsForPublicDisplay } from '../lib/jobDisplayWindow.js';
import {
  readCachedPublicJobs,
  readCachedPublicCompanies,
  writeCachedPublicCompanies,
  clearCachedPublicCompanies,
  COMPANY_DIRECTORY_CACHE_TTL_MS,
} from '../lib/publicJobsSessionCache.js';
import { filterVerifiedCareerCompanies } from '../lib/companyCareerVerification.js';


export const EXCLUDED_DIRECTORY_COMPANIES = new Set([
  'bairesdev',
  'turing',
  'google',
  'uber',
  'armani exchange',
  'escape academy',
  'with ease education india',
  'tablets india',
  'fresenius medical care',
  'planetspark',
  'patra corporation',
]);

export const KNOWN_COMPANY_DEFAULTS = {
  // IT & Software
  'Inventrax': {
    website: 'https://www.inventrax.com',
    careers_url: 'https://pms.inventrax.com/hiring?q=Vishakapatnam',
    category: 'IT & Software',
  },
  'Tata Consultancy Services': {
    website: 'https://www.tcs.com',
    careers_url: 'https://www.tcs.com/careers/india',
    category: 'IT & Software',
  },
  'TCS': {
    website: 'https://www.tcs.com',
    careers_url: 'https://www.tcs.com/careers/india',
    category: 'IT & Software',
  },
  'Infosys': {
    website: 'https://www.infosys.com',
    careers_url: 'https://career.infosys.com/joblist',
    category: 'IT & Software',
  },
  'Cognizant': {
    website: 'https://www.cognizant.com',
    careers_url: 'https://careers.cognizant.com/india-en/locations/',
    category: 'IT & Software',
  },
  'Tech Mahindra': {
    website: 'https://www.techmahindra.com',
    careers_url: 'https://careers.techmahindra.com/CurrentOpportunity.aspx',
    category: 'IT & Software',
  },
  'Wipro': {
    website: 'https://www.wipro.com',
    careers_url: 'https://careers.wipro.com/search/?q=&locationsearch=Visakhapatnam',
    category: 'IT & Software',
  },
  'Concentrix': {
    website: 'https://www.concentrix.com',
    careers_url: 'https://jobs.concentrix.com/job-search/?country=India&city=Visakhapatnam',
    category: 'BPO & KPO',
  },
  'Cushman & Wakefield': {
    website: 'https://www.cushmanwakefield.com',
    careers_url: 'https://cw.wd1.myworkdayjobs.com/External?q=Vizag',
    category: 'Real Estate & Facilities',
  },
  'Credit Saison India': {
    website: 'https://creditsaison.in',
    careers_url: 'https://saison.wd102.myworkdayjobs.com/Credit_Saison_India?q=Visakhapatnam',
    category: 'Banking & Finance',
  },
  'Growww Tech': {
    website: 'https://growwwtech.com',
    careers_url: 'https://growwwtech.com/careers',
    category: 'IT & Software',
  },
  'DMart - Avenue Supermarts Ltd': {
    website: 'https://www.dmartindia.com',
    careers_url: 'https://careers.dmartindia.com/ASL/search/?q=&locationsearch=Visakhapatnam',
    category: 'Retail',
  },
  'Conduent': {
    website: 'https://www.conduent.com',
    careers_url: 'https://careers.conduent.com/us/en/search-results?keywords=Visakhapatnam',
    category: 'IT & Software',
  },
  'WNS': {
    website: 'https://www.wns.com',
    careers_url: 'https://careers.smartrecruiters.com/WNSGlobalServices144?search=Visakhapatnam',
    category: 'IT & Software',
  },
  'Miracle Software Systems': {
    website: 'https://www.miraclesoft.com',
    careers_url: 'https://careers.miraclesoft.com/open-positions/',
    category: 'IT & Software',
  },
  'Miracle software systems': {
    website: 'https://www.miraclesoft.com',
    careers_url: 'https://careers.miraclesoft.com/open-positions/',
    category: 'IT & Software',
  },
  'Miraclesoft': {
    website: 'https://www.miraclesoft.com',
    careers_url: 'https://careers.miraclesoft.com/open-positions/',
    category: 'IT & Software',
  },
  'Fluentgrid Limited': {
    website: 'https://fluentgrid.com',
    careers_url: 'https://fluentgrid.com/careers/?job__location_spec=visakhapatnam',
    category: 'IT & Software',
  },
  'Fluentgrid': {
    website: 'https://fluentgrid.com',
    careers_url: 'https://fluentgrid.com/careers/?job__location_spec=visakhapatnam',
    category: 'IT & Software',
  },
  'Symbiosis Technologies': {
    website: 'https://symbiosystech.com',
    careers_url: 'https://symbiosystech.com/',
    category: 'IT & Software',
  },
  'Symbiosys Technologies': {
    website: 'https://symbiosystech.com',
    careers_url: 'https://symbiosystech.com/',
    category: 'IT & Software',
  },
  'Mouri Tech': {
    website: 'https://www.mouritech.com',
    careers_url: 'https://www.mouritech.com/careers/',
    category: 'IT & Software',
  },
  'Patra India': {
    website: 'https://patracorp.com',
    careers_url: 'https://careers.patracorp.com/jobs',
    category: 'IT & Software',
  },
  'Patra Corporation': {
    website: 'https://patracorp.com',
    careers_url: 'https://careers.patracorp.com/jobs',
    category: 'IT & Software',
  },
  'Turing': {
    website: 'https://www.turing.com',
    careers_url: 'https://work.turing.com/jobs?interest=software-engineer',
    category: 'IT & Software',
  },
  'Innocito': {
    website: 'https://innocito.com',
    careers_url: 'https://innocito.com/careers',
    category: 'IT & Software',
  },
  'Sails Software': {
    website: 'https://sailssoftware.com',
    careers_url: 'https://careers.sailssoftware.com/sailssoftware/',
    category: 'IT & Software',
  },
  'iMerit': {
    website: 'https://imerit.ai',
    careers_url: 'https://imerit.ai/careers/',
    category: 'IT & Software',
  },
  'XTGlobal': {
    website: 'https://www.xtglobal.com',
    careers_url: 'https://xtglobal.zohorecruit.in/jobs/Careers',
    category: 'IT & Software',
  },
  'Amazon': {
    website: 'https://www.amazon.in',
    careers_url: 'https://www.amazon.jobs/en/search?city=Visakhapatnam&country=IND&county=Visakhapatnam&latitude=17.7199&loc_query=Visakhapatnam%2C+Andhra+Pradesh%2C+India&longitude=83.26281&radius=24km&region=Andhra+Pradesh',
    category: 'IT & Software',
  },
  'Synstack Technologies': {
    website: 'https://www.synstacktech.com',
    careers_url: 'https://www.synstacktech.com/',
    category: 'IT & Software',
  },
  'Cerebra Consulting Inc.': {
    website: 'https://cerebra-consulting.com',
    careers_url: 'https://cerebra-consulting.com/',
    category: 'IT & Software',
  },
  'Sri Tech Solutions': {
    website: 'https://sritechsolutions.com',
    careers_url: 'https://sritechsolutions.com/job-openings/?job__location_spec=visakhapatnam',
    category: 'IT & Software',
  },
  'SRI Tech Solutions Inc.': {
    website: 'https://sritechsolutions.com',
    careers_url: 'https://sritechsolutions.com/job-openings/?job__location_spec=visakhapatnam',
    category: 'IT & Software',
  },
  'TekWissen India': {
    website: 'https://tekwissen.com',
    careers_url: 'https://tekwissen.com/career/india/',
    category: 'IT & Software',
  },
  'Infinite Computer Solutions': {
    website: 'https://www.infinite.com',
    careers_url: 'https://sjobs.brassring.com/TGNewUI/Search/Home/Home?partnerid=26656&siteid=5008#keyWord=Visakhapatnam',
    category: 'IT & Software',
  },
  'Phenom': {
    website: 'https://www.phenom.com',
    careers_url: 'https://careers.phenom.com/global/en/search-results?keywords=Visakhapatnam',
    category: 'IT & Software',
  },
  'Phenom People': {
    website: 'https://www.phenom.com',
    careers_url: 'https://careers.phenom.com/global/en/search-results?keywords=Visakhapatnam',
    category: 'IT & Software',
  },
  'Niyukti Systems, Inc': {
    website: 'https://niyukti.ai',
    careers_url: 'https://niyukti.ai/',
    category: 'IT & Software',
  },
  'Celestinfo Software Solutions Pvt. Ltd.': {
    website: 'https://celestinfo.com',
    careers_url: 'https://www.celestinfo.com/careers.html',
    category: 'IT & Software',
  },
  'EDGE 3D TECHNOLOGIES Pvt. Ltd.': {
    website: 'https://www.edge3d.io',
    careers_url: 'https://www.edge3d.io/',
    category: 'IT & Software',
  },
  'Arbhasoft': {
    website: 'https://arbhasoft.com',
    careers_url: 'https://arbhasoft.com/career/',
    category: 'IT & Software',
  },
  'eProSoft': {
    website: 'https://www.eprosoft.com',
    careers_url: 'https://www.eprosoft.com/',
    category: 'IT & Software',
  },
  'Winspire Tech': {
    website: 'https://winspiretech.co',
    careers_url: 'https://winspiretech.co/careers/',
    category: 'IT & Software',
  },
  'Tilicho Labs': {
    website: 'https://www.tilicholabs.com',
    careers_url: 'https://www.tilicholabs.com/',
    category: 'IT & Software',
  },
  'Shvintech India': {
    website: 'https://shvintech.com',
    careers_url: 'https://shvintech.com/careers/',
    category: 'IT & Software',
  },
  'Shvintech': {
    website: 'https://shvintech.com',
    careers_url: 'https://shvintech.com/careers/',
    category: 'IT & Software',
  },
  'Hippo Cloud Technologies': {
    website: 'https://www.hippoclouds.com',
    careers_url: 'https://www.hippoclouds.com/careers',
    category: 'IT & Software',
  },
  'Hippocloud': {
    website: 'https://www.hippoclouds.com',
    careers_url: 'https://www.hippoclouds.com/careers',
    category: 'IT & Software',
  },
  'Cloudxtreme': {
    website: 'https://cloudxtreme.com',
    careers_url: 'https://cloudxtreme.com/join-us/',
    category: 'IT & Software',
  },

  // Healthcare & Pharma
  'Varex Imaging Manufacturing India Pvt. Ltd.': {
    website: 'https://www.vareximaging.com',
    careers_url: 'https://vareximaging.wd103.myworkdayjobs.com/External_Career_Site?locations=6dd16ee3ba301001dd775f79921c0000',
    category: 'Healthcare',
  },
  'MEDFAR': {
    website: 'https://www.medfarsolutions.com',
    careers_url: 'https://careers.smartrecruiters.com/Medfar?search=Visakhapatnam',
    category: 'Healthcare',
  },
  'Pfizer': {
    website: 'https://www.pfizer.com',
    careers_url:
      'https://pfizer.wd1.myworkdayjobs.com/PfizerCareers?locations=e2d3979e3af10195da701f58076c648f&startDate=a6e09e1f3296100014ae1d545f3c0098',
    category: 'Healthcare',
  },
  'Pfizer Healthcare India Private Limited - Vizag': {
    website: 'https://www.pfizer.com',
    careers_url:
      'https://pfizer.wd1.myworkdayjobs.com/PfizerCareers?locations=e2d3979e3af10195da701f58076c648f&startDate=a6e09e1f3296100014ae1d545f3c0098',
    category: 'Healthcare',
  },
  "Dr. Reddy's Laboratories": {
    website: 'https://www.drreddys.com',
    careers_url: 'https://careers.smartrecruiters.com/DrReddysLaboratoriesLimited?search=Visakhapatnam',
    category: 'Healthcare',
  },
  'Hetero': {
    website: 'https://www.hetero.com',
    careers_url: 'https://www.heterohealthcare.com/careers',
    category: 'Healthcare',
  },
  'Hetero Pharmaceuticals': {
    website: 'https://www.hetero.com',
    careers_url: 'https://www.hetero.com/life-at-hetero',
    category: 'Healthcare',
  },
  'Aurobindo Pharma': {
    website: 'https://www.aurobindo.com',
    careers_url: 'https://www.aurobindo.com/careers',
    category: 'Healthcare',
  },
  'Kekule Pharma Limited': {
    website: 'https://www.kekulepharma.com',
    careers_url: 'https://www.kekulepharma.com/opportunities/',
    category: 'Healthcare',
  },
  'Cadila Pharmaceuticals': {
    website: 'https://cadilapharma.com',
    careers_url: 'https://careers.cadilapharma.com/in/en/',
    category: 'Healthcare',
  },
  'Amneal Pharmaceuticals': {
    website: 'https://www.amneal.com',
    careers_url: 'https://amneal.com/careers/',
    category: 'Healthcare',
  },
  'Biocon': {
    website: 'https://www.biocon.com',
    careers_url: 'https://careers.biocon.com/',
    category: 'Healthcare',
  },
  'Granules India': {
    website: 'https://www.granulesindia.com',
    careers_url: 'https://careers.mygranules.com/',
    category: 'Healthcare',
  },
  'Eisai Pharmaceuticals India': {
    website: 'https://www.eisai.co.in',
    careers_url: 'https://www.eisai.co.in/',
    category: 'Healthcare',
  },
  'Pulsus Healthtech': {
    website: 'https://www.pulsus.com',
    careers_url: 'https://www.pulsus.com/careers',
    category: 'Healthcare',
  },
  'Pulsus Group': {
    website: 'https://www.pulsus.com',
    careers_url: 'https://www.pulsus.com/careers',
    category: 'Healthcare',
  },
  'Apollo Hospitals': {
    website: 'https://www.apollohospitals.com',
    careers_url: 'https://www.apollohospitals.com/corporate/careers/',
    category: 'Healthcare',
  },
  'Care Hospitals': {
    website: 'https://www.carehospitals.com',
    careers_url: 'https://www.carehospitals.com/careers',
    category: 'Healthcare',
  },
  'Medicover Hospitals': {
    website: 'https://www.medicoverhospitals.in',
    careers_url: 'https://www.medicoverhospitals.in/careers/',
    category: 'Healthcare',
  },
  'MGM Healthcare': {
    website: 'https://mgmsevenhills.in',
    careers_url: 'https://mgmsevenhills.in/careers/',
    category: 'Healthcare',
  },
  'Aspiro Pharma': {
    website: 'https://aspiropharma.com',
    careers_url: 'https://aspiropharma.com/careers.php',
    category: 'Healthcare',
  },
  'Deccan Fine Chemicals': {
    website: 'https://www.deccanchemicals.com',
    careers_url: 'https://www.deccanchemicals.com/',
    category: 'Healthcare',
  },
  'Transasia Bio-Medicals Ltd.': {
    website: 'https://transasia.co.in',
    careers_url: 'https://transasia.co.in/',
    category: 'Healthcare',
  },
  'ACN Healthcare': {
    website: 'https://www.acnhealthcare.com',
    careers_url: 'https://www.acnhealthcare.com/Careers.html',
    category: 'Healthcare',
  },
  'Benovymed Healthcare': {
    website: 'https://benovymed.com',
    careers_url: 'https://benovymed.com/career-opportunity/',
    category: 'Healthcare',
  },

  // Manufacturing, Engineering & Infrastructure
  'Siemens': {
    website: 'https://www.siemens.com',
    careers_url: 'https://jobs.siemens.com/en_US/externaljobs/SearchJobs/Visakhapatnam?listFilterMode=1',
    category: 'Mechanical Engineering',
  },
  'Rotork': {
    website: 'https://www.rotork.com',
    careers_url: 'https://careers.smartrecruiters.com/Rotork1?search=Visakhapatnam',
    category: 'Mechanical Engineering',
  },
  'Adani Group': {
    website: 'https://www.adani.com',
    careers_url: 'https://careers.adani.com',
    category: 'Manufacturing',
  },
  'Asian Paints': {
    website: 'https://www.asianpaints.com',
    careers_url: 'https://careers.asianpaints.com/search/?q=&locationsearch=Visakhapatnam',
    category: 'Manufacturing',
  },
  'brandix': {
    website: 'https://brandix.com',
    careers_url: 'https://careers.brandix.com/search/?q=&locationsearch=Visakhapatnam',
    category: 'Manufacturing',
  },
  'Brandix': {
    website: 'https://brandix.com',
    careers_url: 'https://careers.brandix.com/search/?q=&locationsearch=Visakhapatnam',
    category: 'Manufacturing',
  },
  'Foxconn': {
    website: 'https://www.foxconn.com',
    careers_url: 'https://recruit.foxconn.com/isite-web-tw/',
    category: 'Manufacturing',
  },
  'GMR Group': {
    website: 'https://www.gmrgroup.in',
    careers_url: 'https://careers.gmrgroup.in/search/?q=&locationsearch=Visakhapatnam',
    category: 'Manufacturing',
  },
  'Indus Towers': {
    website: 'https://www.industowers.com',
    careers_url: 'https://www.industowers.com/careers/',
    category: 'Manufacturing',
  },
  'JLL': {
    website: 'https://www.jll.co.in',
    careers_url: 'https://jll.wd1.myworkdayjobs.com/JLLCareers?locations=38ccc50fa540014356996861e2cc9f0e',
    category: 'Manufacturing',
  },
  'JSE Engineering': {
    website: 'https://www.jseengineering.com',
    careers_url: 'https://jseacademy.com/contact-us/',
    category: 'Manufacturing',
  },
  'KONE': {
    website: 'https://www.kone.in',
    careers_url: 'https://www.kone.in/about-kone/careers.html',
    category: 'Manufacturing',
  },
  'PBL Transport Corporation': {
    website: 'https://www.pbltransport.co.in/',
    careers_url: 'https://jobs.pbltransport.co.in/jobs/Careers',
    category: 'Manufacturing',
  },
  'Stantec': {
    website: 'https://www.stantec.com',
    careers_url: 'https://www.stantec.com/en/careers',
    category: 'Manufacturing',
  },
  'URC Construction (P) Ltd': {
    website: 'https://www.urcindia.com',
    careers_url: 'https://www.urcindia.com/',
    category: 'Manufacturing',
  },

  // Education & Academics
  'GITAM Deemed University': {
    website: 'https://www.gitam.edu',
    careers_url: 'https://careers.gitam.edu/',
    category: 'Education',
  },
  'DA VINCI INTERNATIONAL SCHOOL': {
    website: 'https://davincischool.in',
    careers_url: 'https://davincischool.in/contact.html',
    category: 'Education',
  },
  'Da Vinci International School': {
    website: 'https://davincischool.in',
    careers_url: 'https://davincischool.in/contact.html',
    category: 'Education',
  },
  'Nxtwave Disruptive Technologies': {
    website: 'https://www.ccbp.in',
    careers_url: 'https://www.ccbp.in/careers',
    category: 'Education',
  },
  'Teks Academy': {
    website: 'https://teksacademy.com',
    careers_url: 'https://teksacademy.com/',
    category: 'Education',
  },
  'Kiya World School': {
    website: 'https://kiyaworldschool.com',
    careers_url: 'https://kiyaworldschool.com',
    category: 'Education',
  },
  'Edify Education': {
    website: 'https://edifyschools.com',
    careers_url: 'https://edifyschools.com/career/',
    category: 'Education',
  },
  'Mdn Edify Education': {
    website: 'https://edifyschools.com',
    careers_url: 'https://edifyschools.com/career/',
    category: 'Education',
  },
  'SIMS College': {
    website: 'http://www.simsvizag.com',
    careers_url: 'http://www.simsvizag.com/career',
    category: 'Education',
  },

  // Banking & Financial Services
  'Bajaj Finance': {
    website: 'https://www.bajajfinserv.in',
    careers_url: 'https://www.bajajfinservmarkets.in/careers',
    category: 'Banking & Finance',
  },
  'Bajaj Finserv': {
    website: 'https://www.bajajfinserv.in',
    careers_url: 'https://www.bajajfinservmarkets.in/careers',
    category: 'Banking & Finance',
  },
  'Kotak Mahindra Bank': {
    website: 'https://www.kotak.com',
    careers_url: 'https://www.kotak.bank.in/en/about-us/careers.html',
    category: 'Banking & Finance',
  },
  'IDFC FIRST Bank': {
    website: 'https://www.idfcfirstbank.com',
    careers_url: 'https://careers.idfcfirst.bank.in/in/en/search-results?keywords=Visakhapatnam',
    category: 'Banking & Finance',
  },
  'AU SMALL FINANCE BANK': {
    website: 'https://www.aubank.in',
    careers_url: 'https://www.au.bank.in/careers',
    category: 'Banking & Finance',
  },
  'CSB Bank': {
    website: 'https://www.csb.bank.in',
    careers_url: 'https://www.csb.bank.in/careers',
    category: 'Banking & Finance',
  },
  'DBS Bank': {
    website: 'https://www.dbs.com',
    careers_url: 'https://www.dbs.com/careers/default.page',
    category: 'Banking & Finance',
  },
  'Indusind Bank': {
    website: 'https://www.indusind.com',
    careers_url: 'https://app1100.workline.hr/careers/',
    category: 'Banking & Finance',
  },
  'Karur Vysya Bank': {
    website: 'https://www.kvb.co.in',
    careers_url: 'https://careers.karurvysya.bank.in',
    category: 'Banking & Finance',
  },
  'Muthoot Finance': {
    website: 'https://www.muthootfinance.com',
    careers_url: 'https://www.muthootfinance.com/careers',
    category: 'Banking & Finance',
  },
  'Ujjivan Small Finance Bank': {
    website: 'https://www.ujjivansfb.in',
    careers_url: 'https://www.ujjivansfb.bank.in/careers-home',
    category: 'Banking & Finance',
  },
  'Tata Capital': {
    website: 'https://www.tatacapital.com',
    careers_url: 'https://www.tatacapital.com/careers.html',
    category: 'Banking & Finance',
  },
  'Grihum Housing Finance': {
    website: 'https://grihumhousing.com',
    careers_url: 'https://grihumhousing.com/careers',
    category: 'Banking & Finance',
  },
  'Policybazaar': {
    website: 'https://www.policybazaar.com',
    careers_url: 'https://www.policybazaar.com/careers/',
    category: 'Banking & Finance',
  },
  'Star Union Dai ichi Life Insurance (SUD Life)': {
    website: 'https://www.sudlife.in',
    careers_url: 'https://www.sudlife.in/careers',
    category: 'Banking & Finance',
  },
  'Axis Max Life Insurance': {
    website: 'https://www.maxlifeinsurance.com',
    careers_url: 'https://www.axismaxlife.com/careers',
    category: 'Banking & Finance',
  },
  'Phonepe': {
    website: 'https://www.phonepe.com',
    careers_url: 'https://www.phonepe.com/careers/',
    category: 'Banking & Finance',
  },
  'Paytm': {
    website: 'https://paytm.com',
    careers_url: 'https://jobs.lever.co/paytm?by=location&location=Vizag%2C+Andhra+Pradesh',
    category: 'Banking & Finance',
  },

  // Hospitality & Retail
  'Accor': {
    website: 'https://all.accor.com',
    careers_url: 'https://careers.accor.com/global/en/jobs?options=992&page=1',
    category: 'Hospitality & Retail',
  },
  'Marriott': {
    website: 'https://www.marriott.com',
    careers_url: 'https://careers.marriott.com/jobs?filter%5Bcity%5D%5B0%5D=Visakhapatnam',
    category: 'Hospitality & Retail',
  },
  'Pema Wellness Retreat': {
    website: 'https://www.pemawellness.com',
    careers_url: 'https://pemawellness.com',
    category: 'Hospitality & Retail',
  },
  'SITARAM MOTORS': {
    website: 'https://sitarammotors.royalenfield.com',
    careers_url: 'https://www.sitarammotors.com/',
    category: 'Hospitality & Retail',
  },
  'Decorpot': {
    website: 'https://www.decorpot.com',
    careers_url: 'https://www.decorpot.com/contact-us',
    category: 'Hospitality & Retail',
  },
  'HomeLane': {
    website: 'https://www.homelane.com',
    careers_url: 'https://www.homelane.com/careers',
    category: 'Hospitality & Retail',
  },
  'Livspace': {
    website: 'https://www.livspace.com',
    careers_url: 'https://www.livspace.com/in/careers',
    category: 'Hospitality & Retail',
  },
  'Lenskart': {
    website: 'https://www.lenskart.com',
    careers_url: 'https://www.lenskart.com/careers-at-lenskart?tabId=allCountries',
    category: 'Hospitality & Retail',
  },
  'cult fit': {
    website: 'https://www.cult.fit',
    careers_url: 'https://careers.cult.fit/cult/',
    category: 'Hospitality & Retail',
  },
  'H&M': {
    website: 'https://www.hm.com',
    careers_url: 'https://careers.smartrecruiters.com/HMGroup?search=Vishakhapatnam',
    category: 'Hospitality & Retail',
  },
  'Radisson Hotel Group': {
    website: 'https://www.radissonhotels.com',
    careers_url: 'https://careers.smartrecruiters.com/RHG?search=Visakhapatnam',
    category: 'Hospitality & Retail',
  },
  'Sodexo': {
    website: 'https://www.sodexo.in',
    careers_url: 'https://www.sodexo.in/careers',
    category: 'Hospitality & Retail',
  },
  'Swiggy': {
    website: 'https://www.swiggy.com',
    careers_url: 'https://careers.smartrecruiters.com/SWIGGY?search=Visakhapatnam',
    category: 'Hospitality & Retail',
  },
  'Armani Exchange': {
    website: 'https://www.armaniexchange.com',
    careers_url: 'https://career5.successfactors.eu/career?company=3397177P',
    category: 'Hospitality & Retail',
  },
  'Cactus Communications': {
    website: 'https://cactusglobal.com',
    careers_url: 'https://cactusglobal.com/careers/',
    category: 'IT & Software',
  },
  'Onliest LLC': {
    website: 'https://www.shop-onliest.com',
    careers_url: 'https://www.shop-onliest.com/',
    category: 'IT & Software',
  },
  'Growsin': {
    website: 'https://growsin.com',
    careers_url: 'https://growsin.com/',
    category: 'Sales & Marketing',
  },
  'Skillventory': {
    website: 'https://skillventory.com',
    careers_url: 'https://jobs.skillventory.com/',
    category: 'HR & Admin',
  },
  'Credible Consultancy': {
    website: 'https://www.crediblejobs.in',
    careers_url: 'https://www.crediblejobs.in/p/current-openings.html',
    category: 'HR & Admin',
  },
};

const LOCAL_STORAGE_COMPANIES_KEY = 'vizag_admin_companies_overrides_v1';

function getLocalCompanyOverrides() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(LOCAL_STORAGE_COMPANIES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setLocalCompanyOverride(name, data) {
  try {
    if (typeof localStorage === 'undefined') return;
    const all = getLocalCompanyOverrides();
    all[name] = { ...all[name], ...data };
    localStorage.setItem(LOCAL_STORAGE_COMPANIES_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota or access errors
  }
}

/** Extracts domain as website hint if source/apply url is not aggregator */
function inferWebsiteFromUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (
      host.includes('linkedin.com') ||
      host.includes('naukri.com') ||
      host.includes('indeed.com') ||
      host.includes('google.com')
    ) {
      return '';
    }
    return `${parsed.protocol}//${parsed.hostname}`;
  } catch {
    return '';
  }
}

async function fetchAllRows(table, columns = '*') {
  let allRows = [];
  let from = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .range(from, from + pageSize - 1);

    if (error) {
      if (allRows.length > 0) return { data: allRows, error: null };
      return { data: [], error };
    }
    if (!data || data.length === 0) break;
    allRows = allRows.concat(data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return { data: allRows, error: null };
}

/**
 * Loads all companies from the database:
 * 1. Aggregates distinct company names and job counts from `jobs`.
 * 2. Fetches stored website & career URLs from `companies` table.
 * 3. Merges defaults and local overrides.
 */
export async function fetchAdminCompanies() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  // 1. Fetch all jobs to aggregate companies
  const jobsPromise = fetchAllRows('jobs', 'company, category, location, apply_link, source_url, posted_at, status');

  // 2. Fetch all companies from companies table (fail gracefully if table not yet migrated)
  const companiesPromise = fetchAllRows('companies', '*')
    .catch(() => ({ data: [] }));

  // 3. Fetch employer profiles to pick up registered companies with websites
  const employersPromise = supabase
    .from('employer_profiles')
    .select('company_name, website, linkedin_url, industry, location')
    .then((res) => (res.error ? { data: [] } : res))
    .catch(() => ({ data: [] }));

  const [jobsResult, companiesResult, employersResult] = await Promise.all([
    jobsPromise,
    companiesPromise,
    employersPromise,
  ]);

  if (jobsResult.error) {
    throw new Error(`Failed to load jobs for company list: ${jobsResult.error.message}`);
  }

  const dbSavedCompaniesMap = new Map();
  for (const row of companiesResult.data || []) {
    if (row.name) {
      dbSavedCompaniesMap.set(row.name.trim().toLowerCase(), row);
    }
  }

  const employerProfilesMap = new Map();
  for (const row of employersResult.data || []) {
    if (row.company_name) {
      employerProfilesMap.set(row.company_name.trim().toLowerCase(), row);
    }
  }

  const localOverrides = getLocalCompanyOverrides();
  const aggregated = new Map();

  for (const job of jobsResult.data || []) {
    const rawName = (job.company || '').trim();
    if (!rawName) continue;
    const key = rawName.toLowerCase();

    if (!aggregated.has(key)) {
      aggregated.set(key, {
        name: rawName,
        totalJobs: 0,
        publishedJobs: 0,
        category: job.category || 'General',
        location: job.location || 'Visakhapatnam',
        latestPostedAt: job.posted_at || null,
        sampleUrl: job.apply_link || job.source_url || '',
      });
    }

    const item = aggregated.get(key);
    item.totalJobs += 1;
    if (job.status === 'published') {
      item.publishedJobs += 1;
    }
    if (!item.category || item.category === 'General') {
      if (job.category && job.category !== 'General') {
        item.category = job.category;
      }
    }
  }

  // Also include any companies from `companies` table that might not have active jobs yet
  for (const [key, row] of dbSavedCompaniesMap.entries()) {
    if (!aggregated.has(key)) {
      aggregated.set(key, {
        name: row.name,
        totalJobs: 0,
        publishedJobs: 0,
        category: row.category || 'General',
        location: row.location || 'Visakhapatnam',
        latestPostedAt: row.created_at || null,
        sampleUrl: '',
      });
    }
  }

  // Final merge
  const result = [];
  for (const [key, comp] of aggregated.entries()) {
    const dbRecord = dbSavedCompaniesMap.get(key);
    const employerProfile = employerProfilesMap.get(key);
    const knownDefault = KNOWN_COMPANY_DEFAULTS[comp.name] || {};
    const local = localOverrides[comp.name] || {};

    const website =
      local.website ||
      dbRecord?.website ||
      knownDefault.website ||
      employerProfile?.website ||
      inferWebsiteFromUrl(comp.sampleUrl) ||
      '';

    const linkedinUrl =
      local.linkedin_url || dbRecord?.linkedin_url || employerProfile?.linkedin_url || '';

    const careersUrl =
      local.careers_url ||
      dbRecord?.careers_url ||
      knownDefault.careers_url ||
      '';

    const category =
      dbRecord?.category ||
      employerProfile?.industry ||
      knownDefault.category ||
      comp.category ||
      'General';

    const isActiveForScrape =
      dbRecord?.is_active_for_scrape !== undefined
        ? Boolean(dbRecord.is_active_for_scrape)
        : local.is_active_for_scrape !== undefined
          ? Boolean(local.is_active_for_scrape)
          : Boolean(careersUrl);

    const isExcluded = EXCLUDED_DIRECTORY_COMPANIES.has(comp.name.trim().toLowerCase());
    const isDirectoryApproved =
      local.is_directory_approved !== undefined
        ? Boolean(local.is_directory_approved)
        : isExcluded
          ? false
          : dbRecord?.is_directory_approved !== undefined
            ? Boolean(dbRecord.is_directory_approved)
            : Boolean(knownDefault.careers_url || careersUrl);

    result.push({
      id: dbRecord?.id || null,
      name: comp.name,
      website,
      linkedinUrl,
      careersUrl,
      verifiedCareersUrl: dbRecord?.verified_careers_url || '',
      category,
      location: comp.location || 'Visakhapatnam',
      totalJobs: comp.totalJobs,
      publishedJobs: comp.publishedJobs,
      latestPostedAt: comp.latestPostedAt,
      isActiveForScrape,
      isDirectoryApproved,
      notes: dbRecord?.notes || local.notes || '',
    });
  }

  // Sort: Directory approved first, then with careers_url, then totalJobs desc, then name asc
  return result.sort((a, b) => {
    if (b.isDirectoryApproved !== a.isDirectoryApproved) {
      return (b.isDirectoryApproved ? 1 : 0) - (a.isDirectoryApproved ? 1 : 0);
    }
    const aHasCareer = a.careersUrl ? 1 : 0;
    const bHasCareer = b.careersUrl ? 1 : 0;
    if (bHasCareer !== aHasCareer) return bHasCareer - aHasCareer;
    if (b.totalJobs !== a.totalJobs) return b.totalJobs - a.totalJobs;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Saves company website, careers URL, scrape toggle, and directory approval.
 * Writes to Supabase `companies` table and syncs local override fallback.
 */
export async function saveCompanyDetails({
  name,
  website,
  linkedinUrl,
  careersUrl,
  category,
  location,
  isActiveForScrape,
  isDirectoryApproved,
  notes,
}) {
  if (!name?.trim()) {
    throw new Error('Company name is required.');
  }

  const cleanName = name.trim();
  const cleanWebsite = website?.trim() || null;
  const cleanCareersUrl = careersUrl?.trim() || null;
  const cleanCategory = category?.trim() || null;
  const cleanLocation = location?.trim() || 'Visakhapatnam';
  const cleanNotes = notes?.trim() || null;

  // Always save to local fallback for instant resilience
  setLocalCompanyOverride(cleanName, {
    website: cleanWebsite,
    linkedin_url: linkedinUrl?.trim() || null,
    careers_url: cleanCareersUrl,
    category: cleanCategory,
    location: cleanLocation,
    is_active_for_scrape: isActiveForScrape,
    is_directory_approved: isDirectoryApproved,
    notes: cleanNotes,
  });

  if (!supabase) return { name: cleanName };

  const payload = {
    name: cleanName,
    website: cleanWebsite,
    linkedin_url: linkedinUrl?.trim() || null,
    careers_url: cleanCareersUrl,
    category: cleanCategory,
    location: cleanLocation,
    is_active_for_scrape: Boolean(isActiveForScrape),
    is_directory_approved: Boolean(isDirectoryApproved),
    notes: cleanNotes,
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await supabase
      .from('companies')
      .upsert(payload, { onConflict: 'name' })
      .select('*')
      .single();

    if (error) {
      console.warn('Supabase companies table upsert notice (saved locally):', error.message);
    }
    clearPublicCompaniesCache();
    return data || payload;
  } catch (err) {
    console.warn('Could not write to companies table (saved locally):', err);
    clearPublicCompaniesCache();
    return payload;
  }
}

/**
 * Quick toggle for approving or hiding a company in the public /companies directory.
 */
export async function toggleCompanyDirectoryApproval({ name, isDirectoryApproved }) {
  if (!name?.trim()) return;
  const cleanName = name.trim();

  setLocalCompanyOverride(cleanName, {
    is_directory_approved: isDirectoryApproved,
  });

  clearPublicCompaniesCache();

  if (!supabase) return;

  try {
    const { error } = await supabase
      .from('companies')
      .update({
        is_directory_approved: Boolean(isDirectoryApproved),
        updated_at: new Date().toISOString(),
      })
      .eq('name', cleanName);
    if (error) throw error;
  } catch (err) {
    console.warn('Could not update company directory approval:', err);
    throw err;
  }
}

export const DIRECTORY_SECTORS = [
  { id: 'all', label: 'All Sectors', icon: '🏢' },
  { id: 'it', label: 'IT & Software', icon: '💻', match: ['IT', 'Software', 'Tech', 'Information Technology'] },
  { id: 'pharma', label: 'Pharma & Healthcare', icon: '💊', match: ['Healthcare', 'Pharma', 'Pharmaceutical', 'Hospital', 'Biomedical'] },
  { id: 'education', label: 'Education & Universities', icon: '🎓', match: ['Education', 'University', 'School', 'Academy', 'College'] },
  { id: 'banking', label: 'Banking & Financial', icon: '🏦', match: ['Banking & Finance', 'Banking', 'Finance', 'Insurance', 'Fintech'] },
  { id: 'manufacturing', label: 'Manufacturing & Engineering', icon: '🏭', match: ['Manufacturing', 'Engineering', 'Civil Engineering', 'Mechanical Engineering', 'Electrical / EEE', 'Logistics'] },
  { id: 'hospitality', label: 'Hospitality & Retail', icon: '🏨', match: ['Hospitality & Retail', 'Hospitality', 'Retail', 'Hotel', 'Food', 'Sales & Marketing'] },
];

export function mapCategoryToSector(category = '') {
  const text = String(category || '').trim();
  if (!text) return DIRECTORY_SECTORS[1];

  // Explicit guard: hospitality must always map to hospitality sector, never pharma
  if (/hospitality/i.test(text)) {
    return DIRECTORY_SECTORS.find((s) => s.id === 'hospitality') || DIRECTORY_SECTORS[6];
  }

  for (const s of DIRECTORY_SECTORS) {
    if (s.id === 'all') continue;
    for (const m of s.match) {
      const regex = new RegExp(`\\b${m}\\b`, 'i');
      if (regex.test(text)) return s;
    }
  }

  // Fallback to substring match for compound terms
  const lower = text.toLowerCase();
  for (const s of DIRECTORY_SECTORS) {
    if (s.id === 'all') continue;
    if (s.match.some((m) => lower.includes(m.toLowerCase()))) {
      return s;
    }
  }

  return DIRECTORY_SECTORS[1]; // default to IT & Software
}

let publicCompaniesMemoryCache = null;

export function clearPublicCompaniesCache() {
  publicCompaniesMemoryCache = null;
  clearCachedPublicCompanies();
}

/**
 * Loads approved companies for the public /companies directory page.
 * Returns only directory-approved companies whose saved careers URL exactly matches
 * the URL verified by an admin. This check is also applied to cached records.
 * Caches in browser storage (localStorage & sessionStorage) and memory for >= 10 minutes.
 */
export async function fetchPublicDirectoryCompanies(forceRefresh = false) {
  // 1. Check in-memory cache
  if (!forceRefresh && publicCompaniesMemoryCache) {
    const age = Date.now() - publicCompaniesMemoryCache.timestamp;
    if (
      age < COMPANY_DIRECTORY_CACHE_TTL_MS &&
      Array.isArray(publicCompaniesMemoryCache.companies) &&
      publicCompaniesMemoryCache.companies.length > 0
    ) {
      return filterVerifiedCareerCompanies(publicCompaniesMemoryCache.companies);
    }
  }

  // 2. Check browser storage cache (localStorage / sessionStorage)
  if (!forceRefresh) {
    const cached = readCachedPublicCompanies();
    if (cached?.companies?.length > 0) {
      const verifiedCompanies = filterVerifiedCareerCompanies(cached.companies);
      publicCompaniesMemoryCache = {
        companies: verifiedCompanies,
        timestamp: cached.timestamp,
      };
      return verifiedCompanies;
    }
  }

  if (!supabase) return [];

  // Fetch approved companies
  const companiesRes = await supabase
    .from('companies')
    .select('id, name, website, careers_url, verified_careers_url, category, location, is_directory_approved, notes, last_fetched_at, is_active_for_scrape')
    .eq('is_directory_approved', true)
    .limit(1000);

  // 2. Fetch active public jobs - check public session cache first to eliminate duplicate DB calls
  let publicJobs = [];
  try {
    const cachedJobs = readCachedPublicJobs();
    if (cachedJobs?.jobs?.length) {
      publicJobs = cachedJobs.jobs;
    } else {
      const rawJobs = await fetchJobs();
      publicJobs = filterProcessedJobsForPublicDisplay(rawJobs);
    }
  } catch (err) {
    console.warn('Could not fetch public jobs for company directory counts:', err);
  }

  const normalizeCompName = (name = '') => String(name).trim().toLowerCase().replace(/\s+/g, ' ');

  const exactJobCounts = new Map();
  for (const j of publicJobs) {
    if (j.company) {
      const key = normalizeCompName(j.company);
      exactJobCounts.set(key, (exactJobCounts.get(key) || 0) + 1);
    }
  }



  const rawList = companiesRes.data || [];
  const localOverrides = getLocalCompanyOverrides();

  const result = filterVerifiedCareerCompanies(rawList
    .filter((c) => {
      if (!c.careers_url || c.verified_careers_url !== c.careers_url) return false;
      const key = normalizeCompName(c.name);
      if (EXCLUDED_DIRECTORY_COMPANIES.has(key)) {
        return false;
      }
      return Boolean(c.is_directory_approved);
    })
    .map((c) => {
      const key = normalizeCompName(c.name);
      const local = localOverrides[c.name] || {};
      const known = KNOWN_COMPANY_DEFAULTS[c.name] || {};
      const sector = mapCategoryToSector(local.category || c.category || known.category);
      const activeJobsCount = exactJobCounts.get(key) || 0;
      const website = local.website || c.website || known.website || '';
      const linkedinUrl = local.linkedin_url || '';
      const careersUrl = c.verified_careers_url;

      return {
        id: c.id,
        name: c.name,
        website,
        linkedinUrl,
        careersUrl,
        verifiedCareersUrl: c.verified_careers_url,
        lastFetchedAt: c.last_fetched_at || null,
        isActiveForScrape: Boolean(c.is_active_for_scrape),
        category: local.category || c.category || known.category || sector.label,
        sectorId: sector.id,
        sectorLabel: sector.label,
        sectorIcon: sector.icon,
        location: local.location || c.location || 'Visakhapatnam',
        activeJobsCount,
        isDirectoryApproved: local.is_directory_approved !== undefined ? Boolean(local.is_directory_approved) : true,
        notes: local.notes || c.notes || '',
      };
    })
    .sort((a, b) => {
      // Prioritize companies with live jobs, then by name
      if (b.activeJobsCount !== a.activeJobsCount) {
        return b.activeJobsCount - a.activeJobsCount;
      }
      return a.name.localeCompare(b.name);
    }));


  // Write to browser storage and memory cache for 10+ minutes
  if (result.length > 0) {
    writeCachedPublicCompanies(result);
    publicCompaniesMemoryCache = {
      companies: result,
      timestamp: Date.now(),
    };
  }

  return result;
}

/**
 * Automatically visits a company website and discovers the live career portal URL.
 * Calls /api/fetch-career-portal.
 */
export async function detectCareerPortalFromWebsite(websiteUrl, companyName = '') {
  if (!websiteUrl || !websiteUrl.trim()) {
    throw new Error('Company website URL is required.');
  }

  const res = await fetch('/api/fetch-career-portal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      website: websiteUrl.trim(),
      companyName: companyName?.trim() || '',
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Could not detect an active career portal from this website.');
  }

  return data;
}

export async function fetchDirectCompanyJobsTotalCount() {
  if (!supabase) return 0;
  try {
    const { count, error } = await supabase
      .from('jobs')
      .select('id', { count: 'exact', head: true })
      .eq('source_name', 'Direct Company Website');
    if (error) {
      console.warn('Could not fetch direct company jobs count:', error);
      return 0;
    }
    return count || 0;
  } catch (err) {
    console.warn('Error counting direct jobs:', err);
    return 0;
  }
}

export async function updateCompanyLastFetchedAt(companyId) {
  if (!supabase || !companyId) return;
  try {
    await supabase
      .from('companies')
      .update({
        last_fetched_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', companyId);
  } catch (err) {
    console.warn('Could not update company last_fetched_at:', err);
  }
}
