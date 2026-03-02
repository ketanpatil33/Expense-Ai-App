export interface ParsedTransaction {
  amount: number;
  merchant: string;
  category: string;
  paymentMethod: string;
  date: string;
  rawNotificationText: string;
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Food: [
    "swiggy", "zomato", "dominos", "pizza", "burger", "kfc", "mcdonalds",
    "starbucks", "cafe", "restaurant", "biryani", "dhaba", "hotel", "food",
    "eat", "meal", "kitchen", "chai", "tea", "coffee", "lunch", "dinner",
    "breakfast", "snack", "bakery", "juice", "subway",
  ],
  Travel: [
    "ola", "uber", "rapido", "cab", "taxi", "auto", "bus", "metro", "train",
    "irctc", "airport", "flight", "airline", "indigo", "spicejet", "air india",
    "makemytrip", "goibibo", "booking", "travel", "yatra", "redbus", "ola cabs",
    "rapido bike", "petrol", "fuel",
  ],
  Shopping: [
    "amazon", "flipkart", "myntra", "ajio", "nykaa", "meesho", "reliance",
    "mall", "store", "shop", "market", "buy", "purchase", "cloth", "fashion",
    "shoes", "electronics", "gadget", "mobile", "laptop", "watch",
  ],
  Bills: [
    "electricity", "water", "gas", "bill", "recharge", "airtel", "jio",
    "vodafone", "bsnl", "broadband", "internet", "dth", "tata sky", "rent",
    "emi", "insurance", "loan", "postpaid", "prepaid", "utility",
  ],
  Entertainment: [
    "netflix", "amazon prime", "hotstar", "disney", "spotify", "youtube",
    "movie", "theatre", "pvr", "inox", "bookmyshow", "concert", "game",
    "gaming", "play", "subscription", "zee5", "sonyliv",
  ],
};

const MERCHANT_PATTERNS = [
  /paid to ([A-Za-z0-9 &'.]+?)(?:\s+via|\s+using|\s+on|\s*$)/i,
  /to ([A-Za-z0-9 &'.]+?)(?:\s+via|\s+using|\s+for|\s*UPI|\s*$)/i,
  /(?:merchant|at|for)\s*:\s*([A-Za-z0-9 &'.]+?)(?:\.|,|\s+UPI|\s*$)/i,
  /sent to ([A-Za-z0-9 &'.]+?)(?:\s+using|\s+via|\s*$)/i,
  /payment to ([A-Za-z0-9 &'.]+?)(?:\s+done|\s+via|\s*$)/i,
  /(?:at|@)\s+([A-Za-z0-9 &'.]+?)(?:\s+for|\s+via|\s*$)/i,
];

const AMOUNT_PATTERNS = [
  /(?:Rs\.?|₹|INR)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i,
  /([0-9,]+(?:\.[0-9]{1,2})?)\s*(?:Rs\.?|₹|INR)/i,
  /amount[:\s]+(?:Rs\.?|₹|INR)?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i,
];

const PAYMENT_METHOD_PATTERNS: { pattern: RegExp; method: string }[] = [
  { pattern: /google\s*pay|gpay/i, method: "Google Pay" },
  { pattern: /phonepe/i, method: "PhonePe" },
  { pattern: /paytm/i, method: "Paytm" },
  { pattern: /bhim/i, method: "BHIM" },
  { pattern: /upi/i, method: "UPI" },
  { pattern: /credit\s*card/i, method: "Credit Card" },
  { pattern: /debit\s*card/i, method: "Debit Card" },
  { pattern: /net\s*banking/i, method: "Net Banking" },
  { pattern: /neft|imps|rtgs/i, method: "Bank Transfer" },
];

function extractAmount(text: string): number | null {
  for (const pattern of AMOUNT_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      const cleaned = match[1].replace(/,/g, "");
      const val = parseFloat(cleaned);
      if (!isNaN(val) && val > 0) return val;
    }
  }
  return null;
}

function extractMerchant(text: string): string {
  for (const pattern of MERCHANT_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim().replace(/\s+/g, " ");
    }
  }
  const words = text.split(/\s+/);
  const stopWords = new Set(["paid", "payment", "amount", "debited", "sent", "from", "your", "via", "using", "upi", "ref", "transaction", "successful", "done", "account", "ac", "a/c"]);
  for (const word of words) {
    if (word.length > 3 && !stopWords.has(word.toLowerCase()) && /^[A-Za-z]/.test(word)) {
      return word;
    }
  }
  return "Unknown Merchant";
}

function detectPaymentMethod(text: string): string {
  for (const { pattern, method } of PAYMENT_METHOD_PATTERNS) {
    if (pattern.test(text)) return method;
  }
  return "UPI";
}

function categorize(merchant: string, text: string): string {
  const combined = `${merchant} ${text}`.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (combined.includes(keyword)) return category;
    }
  }
  return "Others";
}

export function parseNotification(text: string): ParsedTransaction | null {
  const isPayment =
    /(?:paid|payment|debited|sent|transferred|debit|transaction|purchase)/i.test(text) &&
    /(?:Rs\.?|₹|INR|[0-9]+)/i.test(text);

  if (!isPayment) return null;

  const amount = extractAmount(text);
  if (!amount) return null;

  const merchant = extractMerchant(text);
  const paymentMethod = detectPaymentMethod(text);
  const category = categorize(merchant, text);

  return {
    amount,
    merchant,
    category,
    paymentMethod,
    date: new Date().toISOString(),
    rawNotificationText: text,
  };
}

export const DEMO_NOTIFICATIONS = [
  "Rs.350 paid to Swiggy via Google Pay UPI. Transaction ID: GP123456789",
  "₹1,200.00 debited from your A/c XXXX1234. UPI transaction to Amazon. Ref: 987654321",
  "You have sent ₹499 to Netflix using PhonePe UPI. Ref No. 112233",
  "Payment of ₹250 done to Ola Cabs via Paytm UPI. Trip from MG Road to Airport.",
  "Rs.2,500 transferred to IRCTC via Net Banking. Train booking confirmed.",
  "₹89 paid to Spotify Premium. Credit Card ending 4321. Auto renewal.",
  "Debited INR 180 from SBI A/c XXXX5678 for UPI transaction to McDonald's",
  "Payment successful! ₹3,600 sent to Reliance JIO for postpaid bill via BHIM UPI",
  "₹750 paid to PVR Cinemas via Debit Card. BookMyShow booking confirmed.",
  "Rs.120 debited. Payment to Cafe Coffee Day via Google Pay. UPI Ref: 445566",
  "₹4,999 purchase at Flipkart. Debit Card XXXX9876. EMI: ₹1,666 x 3 months.",
  "INR 1,500 sent to Airtel for Broadband Bill via PhonePe UPI. Auto pay.",
];
