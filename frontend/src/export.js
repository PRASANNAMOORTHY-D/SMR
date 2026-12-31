import ExcelJS from 'exceljs';
import { api } from './api';

export async function downloadExcel() {
  const [sellers, buyers, products, charges, users] = await Promise.all(
    ['sellers', 'buyers', 'products', 'charges', 'users'].map(n => api(n)));

  // Uses the database; falls back to the browser if trade.js is not added yet
  const saved = await api('trade').catch(e => {
    if (e.message !== 'Not found') throw e;
    return JSON.parse(localStorage.getItem('mandi-v1')) || { bills: [], pays: [] };
  });

  const book = new ExcelJS.Workbook();
  const sheet = (name, columns, rows) => {
    const ws = book.addWorksheet(name);
    ws.columns = columns.split(',').map(key => ({ header: key.replace('_', ' ').toUpperCase(), key, width: 18 }));
    rows.forEach(row => ws.addRow(row));
    ws.getRow(1).font = { bold: true };
  };
  const money = list => list.map(x => ({ ...x, opening_balance: Number(x.opening_balance) }));
  const party = 'name,phone,address,payment_details,opening_balance';

  sheet('Farmers', party, money(sellers));
  sheet('Buyers', party, money(buyers));
  sheet('Products', 'name,unit,category', products);
  sheet('Charges', 'name', charges);
  sheet('Users', 'username,role', users);
  sheet('Farmer bills', 'no,date,name,product,qty,unit,rate,gross,commission,charges,due,status',
    saved.bills.filter(b => b.type === 'sellers'));
  sheet('Buyer bills', 'no,date,kind,name,product,qty,unit,rate,gross,charges,previous,due,status',
    saved.bills.filter(b => b.type === 'buyers'));
  sheet('Payments', 'date,type,name,amount,mode,by', saved.pays);

  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
  link.download = `SMR-data-${new Date().toLocaleDateString('en-CA')}.xlsx`;
  link.click();
  URL.revokeObjectURL(link.href);
}