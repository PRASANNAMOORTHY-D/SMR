const tamil = {
  'Farmer bills': 'விவசாயி பில்கள்', 'Buyer bills': 'வாங்குபவர் பில்கள்', 'Payments': 'பணப் பரிவர்த்தனைகள்',
  'Approvals': 'ஒப்புதல்கள்', 'Summary': 'சுருக்கம்', 'Sellers': 'விவசாயிகள்', 'Buyers': 'வாங்குபவர்கள்',
  'Products': 'பொருட்கள்', 'Charges': 'கட்டணங்கள்', 'Users': 'பயனர்கள்', 'Sign out': 'வெளியேறு',
  '⬇ Download Excel': '⬇ எக்செல் பதிவிறக்கம்', 'Sign in': 'உள்நுழை', 'Username': 'பயனர் பெயர்',
  'Password': 'கடவுச்சொல்', 'Name': 'பெயர்', 'Phone': 'தொலைபேசி', 'Address': 'முகவரி',
  'Payment details': 'பணம் செலுத்தும் விவரம்', 'Opening balance': 'தொடக்க இருப்பு', 'Unit': 'அலகு',
  'Category': 'வகை', 'Role': 'பொறுப்பு', 'Save': 'சேமி', 'Choose': 'தேர்வு செய்க',
  'Data entry': 'தரவு பதிவு', 'Approver': 'ஒப்புதல் அளிப்பவர்', 'Admin': 'நிர்வாகி',
  'Farmer': 'விவசாயி', 'Buyer': 'வாங்குபவர்', 'Product': 'பொருள்', 'Quantity': 'அளவு', 'Rate': 'விலை',
  'Rate (₹)': 'விலை (₹)', 'Commission % (blank is 10)': 'கமிஷன் % (காலியாக இருந்தால் 10)',
  'Commission': 'கமிஷன்', 'Vehicle (₹)': 'வாகனச் செலவு (₹)', 'Manpower (₹)': 'ஆள் கூலி (₹)',
  'Other (₹)': 'இதர செலவு (₹)', 'Bags (₹)': 'பை கட்டணம் (₹)', 'Loading (₹)': 'ஏற்றும் கூலி (₹)',
  'Bill type': 'பில் வகை', 'Stock': 'சரக்கு', 'Selling rate (SMR only)': 'விற்பனை விலை (SMR மட்டும்)',
  'Amount (₹)': 'தொகை (₹)', 'Amount': 'தொகை', 'Mode': 'செலுத்தும் முறை', 'Cash': 'ரொக்கம்',
  'Bank transfer': 'வங்கிப் பரிமாற்றம்', 'Date': 'தேதி', 'Item': 'விவரம்', 'Product amount': 'பொருள் தொகை',
  'Net payable': 'விவசாயிக்குத் தர வேண்டியது', 'Previous balance': 'முந்தைய பாக்கி',
  'Total payable': 'மொத்தம் செலுத்த வேண்டியது', 'Approve': 'ஒப்புதல் அளி', 'Reject': 'நிராகரி',
  'Print or save PDF': 'அச்சிடு / PDF சேமி', 'No records yet.': 'பதிவுகள் இல்லை.',
  'Nothing is waiting for approval.': 'ஒப்புதலுக்கு எதுவும் நிலுவையில் இல்லை.',
  'Measure': 'விவரம்', 'Value': 'மதிப்பு', 'Farmer purchases': 'விவசாயி கொள்முதல்',
  'Normal sales': 'சாதாரண விற்பனை', 'SMR sales': 'SMR விற்பனை', 'SMR gross margin': 'SMR மொத்த லாபம்',
  'Collected from buyers': 'வாங்குபவர்களிடம் வசூல்', 'Balances': 'பாக்கிகள்', 'Lot': 'லாட்',
  'Received': 'பெற்றது', 'Remaining': 'மீதம்', 'Type': 'வகை', 'Balance': 'பாக்கி'
};

const lang = localStorage.getItem('lang') || 'en';

function translate() {
  const walker = document.createTreeWalker(document.getElementById('root'), NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = node.nodeValue.trim();
    if (Object.hasOwn(tamil, text)) node.nodeValue = node.nodeValue.replace(text, tamil[text]);
  }
}

if (lang === 'ta') {
  document.documentElement.lang = 'ta';
  new MutationObserver(translate).observe(document.getElementById('root'),
    { childList: true, subtree: true, characterData: true });
}

const button = document.createElement('button');
button.textContent = lang === 'ta' ? 'English' : 'தமிழ்';
button.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:20';
button.onclick = () => {
  localStorage.setItem('lang', lang === 'ta' ? 'en' : 'ta');
  location.reload();
};
document.body.appendChild(button);