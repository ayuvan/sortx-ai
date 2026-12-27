// The documents behind the answers. "#page=21" makes most browsers open the PDF at that page.
// The Rules and Bye-Laws are official. The training guide is from a government institute, but it was written for villages.

const RULES_PDF = 'https://www.mpcb.gov.in/sites/default/files/standing_orders/SWM_2026.pdf';
const BYE_LAWS_PDF = 'https://chennaicorporation.gov.in/images/swm_go.pdf';

export const RULES_DRY = {
  source_name: 'Solid Waste Management Rules 2026, meaning of dry waste',
  source_url: `${RULES_PDF}#page=4`,
};
export const RULES_SANITARY_SPECIAL = {
  source_name: 'Solid Waste Management Rules 2026, meaning of sanitary and special care waste',
  source_url: `${RULES_PDF}#page=5`,
};
export const RULES_WET = {
  source_name: 'Solid Waste Management Rules 2026, meaning of wet waste',
  source_url: `${RULES_PDF}#page=6`,
};
export const RULES_GARDEN = {
  source_name: 'Solid Waste Management Rules 2026, duties of residents',
  source_url: `${RULES_PDF}#page=7`,
};
export const BYE_LAWS_LIST_2 = {
  source_name: 'Chennai Solid Waste Management Bye-Laws 2019, Schedule II',
  source_url: `${BYE_LAWS_PDF}#page=21`,
};
export const BYE_LAWS_LIST_3 = {
  source_name: 'Chennai Solid Waste Management Bye-Laws 2019, Schedule III',
  source_url: `${BYE_LAWS_PDF}#page=22`,
};
export const TRAINING_GUIDE = {
  source_name: 'NIRDPR waste guide for villages, 2018',
  source_url: 'https://nirdpr.org.in/nird_docs/sb/sb300818.pdf#page=19',
};
// Not a rule for bins: these two only explain why the item is still "Not sure".
export const CITIZEN_MATTERS = {
  source_name: 'Citizen Matters Chennai guide',
  source_url: 'https://citizenmatters.in/getting-started-with-source-segregation/',
};
export const CPCB_COVID = {
  source_name: 'CPCB COVID guidelines 2020',
  source_url: 'https://www.vmmc-sjh.mohfw.gov.in/sites/default/files/Rev_%204-CPCB-Guidelines.pdf',
};
