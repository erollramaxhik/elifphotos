const ids="1470770841072-f978cf4d019e 1470252649378-9c29740c9fa8 1464822759023-fed622ff2c3b 1519501025264-65ba15a82390 1487958449943-2429e8be8625 1507525428034-b723cf961d3e 1490750967868-88aa4486c946 1470071459604-3b5ec3a7fe05 1500530855697-b586d89ba3ee 1519608487953-e999c86e7455".split(" ")
require("fs").writeFileSync("sources.json",JSON.stringify(ids))
ids.forEach((id,i)=>require("child_process").execFile("curl.exe",["-fsSL","https://images.unsplash.com/photo-"+id+"?w=2200&q=85","-o","public/"+i+".jpg"],e=>console.log(i,e?.message)))
