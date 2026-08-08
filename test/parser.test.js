const fs=require('fs');
let src='';
for(const f of ['Config','BankTemplates','Parser']) src+=fs.readFileSync(require('path').join(__dirname,'..','src',f+'.gs'),'utf8')+'\n';
// stub the Apps Script globals the parser path touches
const stub=`
var PropertiesService={getScriptProperties:()=>({getProperty:k=>(k==='BANK_TEMPLATE'?BANK:null),setProperty:()=>{}})};
var SpreadsheetApp={getActiveSpreadsheet:()=>null};
var Session={getScriptTimeZone:()=>'UTC'};
var Logger={log:()=>{}};
var UrlFetchApp={fetch:()=>{throw new Error('no network in test')}};
var BANK='auto';
`;
eval(stub+src);

const cases=[
 ['HDFC rupay cc upi','Rs.45.00 has been debited from your HDFC Bank RuPay Credit Card XX1111 to q895370803@ybl CORNER STORE on 13-04-26.'],
 ['HDFC cc direct','Rs.1204.00 is debited from your HDFC Bank Credit Card ending 1111 towards AMAZON on 27 Jan, 2026 at 18:04:40.'],
 ['HDFC cc direct spaced','Rs. 2229.56 has been debited from your HDFC Bank Credit Card ending 1111 towards CLOUD SUB on 22 Jun, 2026 at 13:38'],
 ['HDFC savings upi','Rs.65.00 has been debited from account 2222 to VPA gpay@xxx CITY MEDICALS on 28-03-26.'],
 ['HDFC cc vpa paren','Rs.872.00 is debited from your HDFC Bank RuPay Credit Card ending 1111 and credited to VPA msttpay@icici (MSTT TRANSPORT) on 07 Jun, 2026.'],
 ['HDFC savings paren','Rs.200.00 is debited from your account ending 2222 towards VPA 7306383076@superyes (RIDE PA) on 21-06-26.'],
 ['HDFC debit card pos','Rs.300.00 is debited from your HDFC Bank Debit Card ending 3333 at CHIEF EXECUTIVE OFFICE on 07 Jun, 2026 at 14:40:15.'],
 ['ICICI acct','INR 450.00 debited from A/c XX4444 towards UBER INDIA on 12-08-26.'],
 ['SBI acct','Rs.1200 debited from your A/c X5555 transfer to RAJESH KUMAR Ref 123'],
 ['Axis card','INR 899.00 spent on Axis Bank Card no. XX6666 at BOOKSTORE on 01-02-26'],
 ['Generic fallback','Your wallet was charged USD 12.50 for a purchase today.'],
 ['OTP (should NOT match)','Your OTP is 123456. Do not share it with anyone.'],
 ['Statement (should NOT match)','Your monthly statement is ready to view.'],
];

let pass=0, fail=0;
for(const [name,body] of cases){
  const r=parseAlert_(body);
  const shouldMatch=!name.includes('NOT');
  const ok = shouldMatch ? (r && r.amount>0) : !r;
  console.log((ok?'PASS':'FAIL').padEnd(5), name.padEnd(26), r?`amt=${r.amount} merchant="${r.merchant}" acct=${r.account} pay=${r.payment} via=${r.via}`:'null');
  ok?pass++:fail++;
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);

// Run with: node test/parser.test.js   (from the repo root)
// Add a case for your own bank before trusting a new pattern with real data.
