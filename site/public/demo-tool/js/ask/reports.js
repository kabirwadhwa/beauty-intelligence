/* The regular reports. "The latest full week" is always the last one in the sales data. */
export const REPORTS = [
  { name: 'Weekly review', gives: 'PowerPoint, 6 slides', ask: 'Build the weekly review of the latest full week as a PowerPoint of 6 slides: sales against last year, stores and e-shop, like for like, brands, offers, and what to do next.' },
  { name: 'Offer split, stores only', gives: 'PowerPoint, 1 slide', ask: 'Make the offer split slide for the latest full week, stores only, in exactly the same format as last time.' },
  { name: 'Like for like', gives: 'PowerPoint, 1 slide', ask: 'Make the like-for-like slide for the latest full week: total, stores, e-shop, number of stores, like for like, closed and opened stores, and the bridge between the two years.' },
  { name: 'Board update', gives: 'PowerPoint, 6 slides', ask: 'Make the weekly board slides for the latest full week: headline figures, brands against the week before, the last weeks side by side, best lines, customers by segment, three insights.' },
  { name: 'CRM results', gives: 'PowerPoint, 1 slide', ask: 'Make the CRM results slide for the latest full week, in the same format as last time. I add the Insider exports here.' },
  { name: 'Retention by supplier', gives: 'Excel', ask: 'Customer retention for our three largest suppliers over the same period this year and last year, in Excel, stores and e-shop apart.' },
  { name: 'Contact list', gives: 'Excel for Insider or the stores', ask: 'Build a contact list in Excel: customers with two or more purchases in the last 12 months who have not bought for 90 days, with card number, preferred store, tier and last purchase. Tell me how many there are before you write the file.' }];
