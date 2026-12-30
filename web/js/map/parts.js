/* What is on the company map. Facts only: what our tools do was read in their code, what Marionnaud runs comes from public pages.
   State of a part: live = works today, part = incomplete, or waits for a key or data, theirs = a system Marionnaud runs, not connected here, new = proposed, does not exist.
   Part: [name, icon, state, what it does and what is missing, where it opens or the source]. Checked on 30 December 2026. */
export const CHECKED = '2026-12-30';
export const STATE = { live: ['Works today', 'live'], part: ['Partly built', 'opt'], theirs: ['Marionnaud’s own system', 'own'], new: ['To build', ''] };
const PIM = ['Open Beauty PIM', 'https://vibrant-renewal-production-55cf.up.railway.app/dashboard'], WATCH = ['Open Beauty Watch', 'https://web-production-a0ef984c.up.railway.app'];
const src = (name, url) => ['Source: ' + name, url];
const INSIDER = src('Insider One', 'https://insiderone.com/case-studies/marionnaud/'), SAP = src('SAP, June 2026', 'https://assets.dm.ux.sap.com/nl-sap-connect-day-for-cx-nl/pdfs/marionnaud_cx_connectday_nl.pdf'), EQUADIS = src('Le Monde Informatique, June 2026', 'https://www.lemondeinformatique.fr/actualites/lireamp-marionnaud-centralise-ses-donnees-avec-equadis-100387.html');
const ONESTOCK = src('Le Monde Informatique, December 2022', 'https://www.lemondeinformatique.fr/actualites/lireamp-marionnaud-muscle-sa-gestion-des-commandes-88854.html'), ALLERGEN = src('European Commission', 'https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-products-specific-topics/fragrance-allergens-labelling_en?prefLang=fr');

export const SOURCES = [
  ['Till tickets', 'receipt', 'live', 'Every ticket line from stores and the e-shop. A Power BI file dropped in Ask KOR each week. Next step: have it arrive by itself.', ['Open Data', '#data']],
  ['Insider One', 'mail', 'live', 'Customer file and results of email, SMS and WhatsApp campaigns. Loaded from exports today.', ['Open CRM campaigns', '#marketing']],
  ['Google Analytics', 'chart', 'live', 'Website visits and orders, through Supermetrics.', ['Open Website', '#marketing-web']],
  ['Meta Ads', 'megaphone', 'part', 'Spend and results. The page shows a saved copy; Ask KOR can read it live.', ['Open Meta Ads', '#marketing-ads']],
  ['Google Ads', 'search', 'part', 'The importer is written. No export has been loaded yet.', ['Open Data', '#data']],
  ['Competitor shops', 'tag', 'part', 'Beauty Watch re-reads French shops daily for products searched in the last 30 days, weekly for the others. Its prices do not reach this tool. The prices shown here are a one-off read of Sephora and Nocibé in December.', WATCH],
  ['Supplier files', 'truck', 'theirs', 'Equadis is to collect product data from about 300 suppliers. Switzerland came first; France is planned for January 2027. Beauty PIM could take that file.', EQUADIS],
  ['Stock and orders', 'box', 'theirs', 'OneStock was chosen in 2022 to manage orders. Current use is not confirmed. No stock file reaches our tools.', ONESTOCK],
];
/* started, but nothing arrives regularly yet: drawn with a dashed line */
export const WAITING = ['Google Ads', 'Competitor shops'];
export const FOUNDATION = [
  ['One customer', 'user', 'live', 'Tills and customer file are joined on the loyalty card, with card numbers replaced by codes. Website visitors are not joined.', ['Open Customers', '#customers']],
  ['One product', 'barcode', 'part', 'Products come from till names. The barcode is what will join them to Beauty PIM and Beauty Watch.', ['Open Products', '#products']],
  ['One store list', 'store', 'live', 'Every store code and the e-shop, from the tills.', ['Open Sales', '#sales']],
  ['One calendar', 'calendar', 'new', 'Launch dates that bind the product page, stock, staff training and ads together, with brand offers and sales periods. Winter sales run from 6 January to 9 February 2027 in most of France.', src('Service Public', 'https://entreprendre.service-public.gouv.fr/actualites/A17952')],
];
export const DECIDE = [
  ['Targets', 'target', 'new', 'Sales and margin targets by month. Without them the tool can only compare with last year.'],
  ['Range', 'grid', 'new', 'Which brands and products are sold, and in which stores.'],
  ['Price policy', 'tag', 'new', 'How far a price may move, and the lowest margin allowed.'],
  ['Budget', 'coins', 'new', 'Money for media and offers, including what brands pay.'],
];
export const KNOWLEDGE = [
  ['Report rules', 'book', 'live', 'The definitions Ask KOR follows, and the rules you teach it.', ['Open Ask KOR', '#kor']],
  ['Market notes', 'note', 'part', 'Competitor offers and emails, typed by hand.', ['Open Market notes', '#market-notes']],
  ['Ingredients', 'flask', 'live', 'The European ingredient list, held in Beauty PIM.', PIM],
  ['Brand terms', 'contract', 'new', 'What each brand allows: channels, images, offers, marketplaces.'],
];
export const ENGINE = [
  ['Recommendation engine', 'spark', 'live', 'Picks one action per customer: second visit, Christmas comeback, replenish or win back. Then ranks them by expected sales.', ['Open Contact lists', '#customers-lists']],
  ['Ask KOR', 'chat', 'live', 'Answers questions on every ticket line and makes PowerPoint, Excel and contact lists.', ['Open Ask KOR', '#kor']],
  ['Beauty PIM', 'barcode', 'live', 'The product library. Works on its own: no data link to this tool yet.', PIM],
  ['Beauty Watch', 'eye', 'live', 'Competitor prices in France, re-read daily or weekly. Works on its own: no data link to this tool yet.', WATCH],
];
/* link: does its data reach this tool today? yes, alone (another of our tools, not linked), no */
export const MODULES = [
  { name: 'Range and launches', text: 'Decide what to sell, where and when', link: 'no', parts: [
    ['Sales by brand', 'chart', 'live', 'What sells, by brand, category and store, against last year.', ['Open Sales', '#sales']],
    ['Find range gaps', 'search', 'new', 'Products competitors sell well and Marionnaud does not have. Needs the full competitor range from Beauty Watch.'],
    ['Gift sets', 'gift', 'part', 'The engine spots sets and suggests this season’s to people who bought one last Christmas. Planning which sets to buy is not built.', ['Open Contact lists', '#customers-lists']],
    ['Brand agreements', 'contract', 'new', 'Luxury brands choose who may sell them and can refuse third-party marketplaces. Check it before listing.', src('CMS on the Coty ruling', 'https://cms.law/fr/fra/legal-updates/distribution-selective-et-vente-des-produits-sur-une-plateforme-en-ligne')],
    ['Buying plan', 'coins', 'new', 'A proposed order by product, for a buyer to approve.'],
    ['End of range', 'exit', 'new', 'What to stop, and how to sell what is left. French law restricts destroying unsold goods; hygiene products must normally be donated.', src('Osborne Clarke', 'https://www.osborneclarke.com/fr/insights/interdiction-de-destruction-des-invendus-non-alimentaires')]] },
  { name: 'Product library', text: 'One correct sheet per product', link: 'alone', parts: [
    ['Take in files', 'truck', 'live', 'Reads supplier and retailer files. Uploaded by hand.', PIM],
    ['Match barcodes', 'barcode', 'live', 'Merges the same product from several files. Two near-equal matches wait for a person; other close name matches are merged automatically.', PIM],
    ['Read ingredients', 'flask', 'live', 'Splits the ingredient list and explains each one. It does not check allergen limits.', PIM],
    ['Write the sheet', 'pen', 'live', 'Category, benefits, claims and description, each with its evidence.', PIM],
    ['Sum up reviews', 'star', 'live', 'Collects review evidence from the web and summarises it.', PIM],
    ['You approve', 'check', 'live', 'A person approves or rejects each product. Publishing to marionnaud.fr is not built.', PIM]] },
  { name: 'Price and offers', text: 'Competitive, legal and profitable', link: 'alone', parts: [
    ['Read prices', 'eye', 'live', 'Re-reads products searched in the last 30 days every day, others weekly, and on each search. The free plan keeps only about a dozen products fresh at the big perfumery chains.', WATCH],
    ['Match the size', 'ruler', 'live', 'Rejects a different size, or an eau de toilette for an eau de parfum, when the shop states it.', WATCH],
    ['Compare with ours', 'scale', 'part', 'Our shelf price against Sephora and Nocibé, on a one-off read in December. Not linked to Beauty Watch.', ['Open Competitor prices', '#market']],
    ['Check the margin', 'coins', 'part', 'Ask KOR can read a unit cost from the till file. What brands pay towards offers is not loaded, so the true margin is not known.', ['Open Ask KOR', '#kor']],
    ['Propose a price', 'tag', 'new', 'A price or an offer, with the reason, for the category manager to accept.'],
    ['Claim brand money', 'contract', 'new', 'Many offers are paid by the brand. The true margin is known only after the claim.']] },
  { name: 'Stock and supply', text: 'The right product in the right store', link: 'no', parts: [
    ['Forecast', 'chart', 'new', 'Expected sales by product and store. The ticket history to build it is already here.'],
    ['Order', 'truck', 'new', 'Proposed orders to suppliers, within a budget.'],
    ['Check dates', 'calendar', 'new', 'Batch and expiry dates at reception, with testers and samples kept apart from stock to sell.'],
    ['Share out', 'store', 'new', 'Move products between stores before one runs out.'],
    ['Route web orders', 'route', 'theirs', 'OneStock was chosen in 2022 so stores could choose which web orders to prepare. Current use is not confirmed.', ONESTOCK],
    ['Out-of-stock alert', 'bell', 'new', 'Best sellers about to run out. One missing shade is a lost sale, so it counts each shade.']] },
  { name: 'Marketing and media', text: 'Bring people in, and see what paid off', link: 'yes', parts: [
    ['Campaign plan', 'calendar', 'new', 'Who gets which message and when, tied to launches and stock.'],
    ['Email, SMS, WhatsApp', 'mail', 'live', 'Results by campaign, from Insider exports.', ['Open CRM campaigns', '#marketing']],
    ['Meta Ads', 'megaphone', 'part', 'Spend and results by campaign, from a saved copy.', ['Open Meta Ads', '#marketing-ads']],
    ['Website', 'globe', 'live', 'Visits, orders and where they come from.', ['Open Website', '#marketing-web']],
    ['Google Ads', 'search', 'part', 'Importer ready, no file loaded.', ['Open Data', '#data']],
    ['Media sold to brands', 'screen', 'theirs', 'Marionnaud’s unit Optimo sells ads online and on 800 screens across 390 French stores.', src('mind Retail', 'https://www.mind.eu.com/retail/en/article/retail-media-marionnaud-bets-on-print-with-figaro-to-boost-drive-to-store/')]] },
  { name: 'Stores, site and institut', text: 'Advise, sell and treat', link: 'yes', parts: [
    ['Lists for store staff', 'list', 'part', 'Customers to call, by store. The engine makes the files; someone has to run it and hand them out.', ['Open Contact lists', '#customers-lists']],
    ['Site and app', 'globe', 'theirs', 'As reported around 2024: the site’s front end is SAP’s, with virtual make-up from L’Oréal.', src('Republik Retail, undated', 'https://www.republik-retail.fr/solutions-techno/omnicanal/comment-marionnaud-redefinit-l-experience-client-de-son-site-e-commerce.html')],
    ['Click and collect', 'bag', 'theirs', 'One-hour pick-up from store stock, launched in 2018.', src('FashionNetwork, 2018', 'https://fr.fashionnetwork.com/news/Marionnaud-lance-le-click-collect-express,1021544.html')],
    ['Beauty treatments', 'hand', 'theirs', 'Institut treatments, booked online. No booking data reaches our tools.', src('Paris Select, April 2026', 'https://www.parisselectbook.com/2026/04/30/peau-lumineuse-pour-lete-les-5-soins-visage-stars-de-linstitut-marionnaud/')],
    ['Adviser helper', 'spark', 'new', 'Shade, routine and ingredient answers at the counter, from the product library.'],
    ['What staff heard', 'note', 'new', 'Store staff say what came of each call, so the next list is better.']] },
  { name: 'Customers and loyalty', text: 'Bring them back at the right moment', link: 'yes', parts: [
    ['Behaviours', 'users', 'live', 'Eight groups of customers by what, where and how they buy.', ['Open Customer behaviours', '#customers-journeys']],
    ['Who to contact', 'target', 'live', 'One reason and one product per customer, ranked by expected sales.', ['Open Contact lists', '#customers-lists']],
    ['Keep 10% aside', 'split', 'live', 'One customer in ten is left out of these lists, to see what the message really adds. Other Insider campaigns may still reach them.', ['Open Contact lists', '#customers-lists']],
    ['Send', 'mail', 'part', 'Files for Insider work today. The direct link is written and waits for a key. Lists saved in this app do not reach the engine yet.', ['Open Contact lists', '#customers-lists']],
    ['Points and cheques', 'card', 'theirs', 'Marionnaud Privilège: €1 is 1 point, 150 points give a €7.50 cheque. We load the tier only.', src('Milesopedia, October 2026', 'https://milesopedia.fr/programme-fidelite/marionnaud/')],
    ['Measure', 'scale', 'part', 'Compares contacted customers with the 10% kept aside. Written, never yet run on a real campaign.']] },
  { name: 'Customer care', text: 'Solve it, then learn from it', link: 'no', parts: [
    ['Take the request', 'chat', 'theirs', 'SAP Service Cloud, live since May 2025.', SAP],
    ['Find the order', 'search', 'theirs', 'Agents see orders and store stock in one screen.', SAP],
    ['Skin reaction', 'alert', 'theirs', 'Reports of reactions to a product are handled in the same tool.', SAP],
    ['Draft the reply', 'pen', 'new', 'A reply for the agent to check, using the product library.'],
    ['Returns and refunds', 'coins', 'new', 'A proposed refund within a limit you set. Above it, a person decides. Returns already show in till sales.'],
    ['Tell the product team', 'route', 'new', 'Repeated complaints go back to the product sheet and to buying.']] },
];
export const CHECKS = [
  ['Allergen labels', 'flask', 'new', '56 more fragrance allergens must be named on the label. New products since 31 July 2026; older stock may be sold until 31 July 2028.', ALLERGEN],
  ['Lowest 30-day price', 'tag', 'new', 'An announced price cut must show the lowest price of the 30 days before it.', src('DGCCRF', 'https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques-et-les-faq/annonces-de-reduction-de-prix-ce-que-vous-devez-savoir')],
  ['Agreed to be contacted', 'mail', 'theirs', 'Left to Insider today. This tool does not hold consent. Since 2026 the CNIL also asks for consent to most email tracking pixels.', src('CNIL', 'https://cnil.fr/fr/faq-recommandation-pixels-courriers-electroniques')],
  ['Claims have proof', 'check', 'live', 'Beauty PIM marks each claim as proven, supported, unproven or conflicting.', PIM],
  ['Sales data complete', 'calendar', 'part', 'A command lists missing days and partial weeks. Overlapping files are counted once. The app does not show the gaps yet.', ['Open Data', '#data']],
  ['Right to sell', 'contract', 'new', 'The brand allows this product in this channel.'],
];
export const UNDER = [
  ['Finance', 'coins', 'new', 'Margin by brand after brand funding, and targets by month. Only sales and a unit cost are here today.'],
  ['Staff and training', 'users', 'new', 'Who works where, what they know about each launch, and what their contact lists brought in.'],
  ['Running the stores', 'store', 'new', 'Openings, displays, testers and samples, and stock losses. The tills show sales by store, nothing else.'],
  ['Legal and privacy', 'contract', 'part', 'Card numbers are replaced by codes and each retailer’s data is kept apart. Contracts and consent live elsewhere.', ['Open Data', '#data']],
];
export const LOOP = [
  ['New till file', 'receipt', 'live', 'You drop it in Ask KOR. For the engine, someone runs one command.', ['Open Ask KOR', '#kor']],
  ['Check the data', 'check', 'part', 'A command lists missing days and partial weeks. The app does not show them yet.', ['Open Data', '#data']],
  ['Rank customers', 'target', 'live', 'The engine rebuilds the contact lists.', ['Open Contact lists', '#customers-lists']],
  ['You say yes', 'user', 'part', 'You pick a list in the app. The yes does not reach the engine by itself yet.', ['Open Contact lists', '#customers-lists']],
  ['Send', 'mail', 'part', 'The CRM team loads the file in Insider and builds the message.'],
  ['Measure', 'scale', 'part', 'Contacted against kept aside. Not yet run on a real campaign.'],
];
export const RESULTS = [
  ['Sales', 'chart', 'live', 'By week, brand, store and category.', ['Open Sales', '#sales']], ['Customers', 'users', 'live', 'Behaviours and lists.', ['Open Customers', '#customers']], ['Marketing', 'megaphone', 'live', 'CRM, ads and website.', ['Open Marketing', '#marketing']],
  ['Prices', 'tag', 'part', 'A one-off read in December.', ['Open Market', '#market']], ['Stock', 'box', 'new', 'No stock data yet.'],
];
export const PEOPLE = [
  ['Head office', 'user', 'live', 'Decides range, brand deals, price policy and budget. Reads Home and asks KOR.', ['Open Home', '#home']],
  ['CRM team', 'mail', 'part', 'Builds the message in Insider and presses send.', ['Open Contact lists', '#customers-lists']],
  ['Store staff', 'store', 'part', 'Call the customers on their list. Nobody records the outcome yet.'],
  ['Brands', 'contract', 'new', 'Approve images and wording, and pay for offers and media.'],
];
export const STOPS = [
  ['Doubtful product match', 'barcode', 'live', 'Beauty PIM pauses a row when two products match almost equally.', PIM, 'Catalogue'],
  ['Days missing in sales', 'calendar', 'part', 'A command lists the gap. The app does not stop or warn yet.', ['Open Data', '#data'], 'You'],
  ['Allergen not on label', 'flask', 'new', 'Hold the product page.', ALLERGEN, 'Regulatory'],
  ['Margin too low', 'coins', 'new', 'Hold the price or the offer.', null, 'Category manager'],
  ['Crossed-out price is wrong', 'tag', 'new', 'Stop the offer.', null, 'Pricing and legal'],
  ['Best seller runs out', 'box', 'new', 'Pause its ads and move stock.', null, 'Supply'],
  ['Skin reaction reported', 'alert', 'new', 'Should always go to a person. Marionnaud’s care desk handles these cases today.', SAP, 'Customer care'],
  ['Brand refuses content', 'contract', 'new', 'Take it down and redo it.', null, 'Marketing'],
];
export const STORES = [
  { name: 'Sales and customers', text: 'Every ticket line, one file per retailer', items: [['Sales store', 'db', 'live', 'Tickets, customers, products and recommendations. Each retailer has its own file, so customers are never mixed.', ['Open Data', '#data']]] },
  { name: 'Product library', text: 'In Beauty PIM, not linked yet', items: [['Product store', 'db', 'live', 'Products, ingredients, evidence and history of every change.', PIM]] },
  { name: 'Market prices', text: 'In Beauty Watch, not linked yet', items: [['Price store', 'db', 'live', 'Each offer seen, with one price a day.', WATCH]] },
  { name: 'Activity log', text: '', items: [['Files loaded', 'list', 'live', 'Every load and engine run is logged.'], ['Lists sent', 'mail', 'part', 'Logged when the engine pushes to Insider or writes its files, not from the app.'], ['AI costs', 'coins', 'part', 'Counted in Beauty PIM. Not counted here.', PIM]] },
];
export const LINKS = [
  { name: 'Selling', items: [['Tills', 'receipt', 'live', 'By file each week. The till system’s name is not public.', ['Open Data', '#data']], ['Online shop', 'globe', 'theirs', 'E-shop sales arrive with the tills. The shop itself is not connected.'], ['Stock', 'box', 'theirs', 'Not connected.', ONESTOCK]] },
  { name: 'Customers', items: [['Insider One', 'mail', 'live', 'Files both ways work. The direct link waits for a key.', INSIDER], ['Loyalty', 'card', 'theirs', 'Tier only, by file.', INSIDER], ['Care desk', 'chat', 'theirs', 'SAP Service Cloud. Not connected.', SAP]] },
  { name: 'Products', items: [['Beauty PIM', 'barcode', 'new', 'The link to build first on the product side: join on the barcode.', PIM], ['Equadis', 'truck', 'theirs', 'Supplier data, France due January 2027.', EQUADIS], ['Purchase costs', 'coins', 'part', 'A unit cost comes with the till file. Not yet checked against real invoices.']] },
  { name: 'Market', items: [['Beauty Watch', 'eye', 'new', 'The link to build first on the price side: join on the barcode.', WATCH], ['Google Analytics', 'chart', 'live', 'Refreshed from the Website page.', ['Open Website', '#marketing-web']], ['Ads', 'megaphone', 'part', 'Meta saved copy, Google Ads not loaded.', ['Open Meta Ads', '#marketing-ads']]] },
];
export const COMPANY = [
  ['Who owns it', 'David Konckier, main shareholder of Bogart, completed the purchase in November 2026. Marionnaud is no longer part of AS Watson. The systems shown were reported before the sale and may change.', 'https://www.premiumbeautynews.com/fr/david-konckier-proprietaire-du,28482', 'Premium Beauty News'],
  ['Size', '687 stores in 8 countries and about €650m of sales, as reported at the sale. Insider One counts 374 stores in France.', 'https://www.premiumbeautynews.com/fr/david-konckier-proprietaire-du,28482', 'Premium Beauty News'],
];
