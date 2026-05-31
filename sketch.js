let rainData = null;
let errorMessage = null;
const baseApiUrl = "https://wic.gov.taipei/OpenData/API/Rain/Get?stationNo=&loginId=open_rain&dataKey=85452C1D";

// 台北市主要測站經緯度座標對照表 (用於地圖定位)
const stationCoords = {
  "湖田國小": { lat: 25.1528, lon: 121.5323 },
  "大屯國小": { lat: 25.1741, lon: 121.4925 },
  "桃源國中": { lat: 25.1397, lon: 121.4914 },
  "北投國小": { lat: 25.1321, lon: 121.5005 },
  "陽明高中": { lat: 25.0945, lon: 121.5148 },
  "太平國小": { lat: 25.0610, lon: 121.5111 },
  "民生國中": { lat: 25.0602, lon: 121.5606 },
  "中正國中": { lat: 25.0336, lon: 121.5201 },
  "三興國小": { lat: 25.0303, lon: 121.5583 },
  "格致國中": { lat: 25.1362, lon: 121.5387 },
  "平等國小": { lat: 25.1278, lon: 121.5714 },
  "至善國中": { lat: 25.1014, lon: 121.5489 },
  "碧湖國小": { lat: 25.0811, lon: 121.5878 },
  "東湖國小": { lat: 25.0689, lon: 121.6169 },
  "瑠公國中": { lat: 25.0372, lon: 121.5847 },
  "舊莊國小": { lat: 25.0402, lon: 121.6186 },
  "博嘉國小": { lat: 25.0000, lon: 121.5886 },
  "北政國中": { lat: 24.9861, lon: 121.5786 },
  "長安國小": { lat: 25.0489, lon: 121.5283 },
  "萬華國中": { lat: 25.0278, lon: 121.4986 },
  "台灣大學(新)": { lat: 25.0175, lon: 121.5397 },
  "雙園": { lat: 25.0232, lon: 121.4925 },
  "中洲": { lat: 25.1235, lon: 121.4608 }
};

// Mappa 變數
let myMap;
let canvas;
const mappa = new Mappa('Leaflet');

// 地圖預設參數 (以台北車站為中心)
const options = {
  lat: 25.0474,
  lng: 121.5170,
  zoom: 12,
  style: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
};

function setup() {
  // 建立畫布並與 Mappa 綁定
  canvas = createCanvas(windowWidth, windowHeight);
  myMap = mappa.tileMap(options);
  myMap.overlay(canvas);

  // 取得資料
  fetchData();
  setInterval(fetchData, 300000);
}

function fetchData() {
  // 使用 corsproxy.io 作為透明的公共 CORS 代理
  // 加上時間戳記 &t= 確保繞過瀏覽器快取，避免因開發環境 Port 切換導致的跨域標頭失效
  let targetUrl = baseApiUrl + "&t=" + Date.now();
  let proxyUrl = "https://corsproxy.io/?" + encodeURIComponent(targetUrl);

  loadJSON(proxyUrl, (data) => {
    console.log("API 原始回傳內容:", data); // 除錯用：查看抓到的原始資料

    let actualData = data;

    // 如果回傳的是物件而非陣列，自動尋找內部的資料陣列 (常見於 data 或 records 屬性)
    if (data && !Array.isArray(data) && typeof data === 'object') {
      actualData = data.data || data.records || Object.values(data).find(Array.isArray);
    }

    if (Array.isArray(actualData)) {
      rainData = actualData;
      if (rainData.length === 0) {
        errorMessage = "API 回傳資料為空陣列";
        console.warn("警告: API 成功連線但沒有任何測站資料");
      } else {
      errorMessage = null;
        console.log("資料更新成功，共載入 " + rainData.length + " 筆測站");
      }
    } else {
      console.error("收到的資料結構:", data);
      errorMessage = "回傳資料格式不正確 (找不到資料陣列)";
    }
  }, (err) => {
    console.error("API 讀取失敗:", err);
    errorMessage = "無法連線至 API (CORS 代理問題)";
  });
}

function draw() {
  clear(); // 清除畫布，讓底層的地圖能透出來
  
  if (errorMessage) {
    textAlign(CENTER, CENTER);
    fill(200, 0, 0);
    textSize(20);
    text("錯誤: " + errorMessage, width / 2, height / 2);
    return;
  }

  if (!rainData) {
    textAlign(CENTER, CENTER);
    textSize(20);
    text("正在讀取即時雨量資料...", width / 2, height / 2);
    return;
  }

  for (let i = 0; i < rainData.length; i++) {
    let station = rainData[i];
    
    // 強化欄位讀取：相容台北市政府 API 的各種可能欄位名
    let lat = Number(station.Latitude || station.lat || station.Lat);
    let lon = Number(station.Longitude || station.lon || station.Lon);
    let name = station.StationName || station.stationName || "未知";
    let val = Number(station.Rainfall10min || station.rain || 0);

    // 檢查座標是否有效
    if (isNaN(lat) || isNaN(lon)) continue;

    // 將經緯度投影到畫布坐標
    let pos = myMap.latLngToPixel(lat, lon);

    if (pos.x > 0 && pos.x < width && pos.y > 0 && pos.y < height) {
      // 根據降雨量 (val) 設定圓圈顏色與大小
      let size = 16 + val * 2;
      let circleColor;
      
      if (val <= 0) {
        circleColor = color(180, 180, 180, 150); // 無降雨：灰色
      } else if (val < 0.5) {
        circleColor = color(0, 255, 255, 200);   // 極微量：青色
      } else if (val < 2) {
        circleColor = color(0, 150, 255, 200);   // 小雨：淺藍
      } else if (val < 10) {
        circleColor = color(0, 0, 255, 200);     // 中雨：深藍
      } else if (val < 20) {
        circleColor = color(255, 255, 0, 220);   // 大雨：黃色
      } else {
        circleColor = color(255, 0, 0, 220);     // 豪雨：紅色
      }

      // 1. 繪製圓點
      noStroke();
      fill(circleColor);
      ellipse(pos.x, pos.y, size, size);

      // 2. 標示站名 (白色描邊，黑色文字，置於圓圈下方)
      stroke(255);
      strokeWeight(3);
      fill(0);
      textAlign(CENTER, TOP);
      textSize(13);
      text(name + (val > 0 ? ` (${val})` : ""), pos.x, pos.y + size / 2 + 5);
    }
  }

  // 左上角標題裝飾
  fill(255, 220);
  noStroke();
  rect(10, 10, 220, 60, 5);
  fill(0);
  textAlign(LEFT, TOP);
  textSize(18);
  text("台北市即時雨量地圖", 20, 20);
  textSize(12);
  text("更新時間: " + new Date().toLocaleTimeString(), 20, 45);

  // 左側即時雨量列表面板
  let listWidth = 220;
  let listTop = 80;
  let listPadding = 15;
  
  // 繪製列表背景
  fill(50, 50, 50, 150); // 灰色半透明
  noStroke();
  rect(10, listTop, listWidth, height - listTop - 20, 5);

  // 繪製列表文字
  fill(255); // 白色文字
  textAlign(LEFT, TOP);
  textSize(14);
  let itemY = listTop + listPadding;
  for (let i = 0; i < rainData.length; i++) {
    let station = rainData[i];
    let name = station.StationName || station.stationName || "未知";
    let val = Number(station.Rainfall10min || station.rain || 0);
    
    text(`${name}: ${val} mm`, 25, itemY);
    itemY += 22; // 行距

    // 如果超出螢幕高度則停止顯示
    if (itemY > height - 40) {
      text("...", 25, itemY);
      break;
    }
  }
}

// 當視窗大小改變時，重新調整畫布大小
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function mousePressed() {
  // 與 draw() 內的數值保持一致
  let listWidth = 220;
  let listTop = 80;
  let listPadding = 15;
  let itemHeight = 22; // 行距

  // 1. 判斷滑鼠是否在列表的寬度範圍內 (x: 10 ~ 230)
  if (mouseX > 10 && mouseX < 10 + listWidth) {
    // 2. 判斷滑鼠是否在列表的高度範圍內
    if (mouseY > listTop + listPadding && mouseY < height - 20) {
      
      // 3. 計算點擊到的是第幾個索引
      let clickedIndex = Math.floor((mouseY - (listTop + listPadding)) / itemHeight);

      if (rainData && clickedIndex >= 0 && clickedIndex < rainData.length) {
        let station = rainData[clickedIndex];
        let lat = Number(station.Latitude || station.lat || station.Lat);
        let lon = Number(station.Longitude || station.lon || station.Lon);

        if (!isNaN(lat) && !isNaN(lon)) {
          // 4. 調用 Leaflet 的 setView 方法跳轉中心點，保持目前的縮放層級
          myMap.map.setView([lat, lon], myMap.map.getZoom());
        }
      }
    }
  }
}
