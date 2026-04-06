// [보안] API 키를 비워두고 실행 시 입력받습니다.
let API_KEY = ""; 
let chatHistory = ""; 
let step = 1; 
let userInitialSymptom = ""; 

// 페이지 로드 시 API 키 확인
window.onload = function() {
    if (!API_KEY) {
        API_KEY = prompt("Gemini API 키를 입력해주세요.\n(키는 브라우저 메모리에만 임시 저장되며 새로고침 시 소멸됩니다)");
        if (!API_KEY) alert("API 키가 없으면 AI 분석 기능이 작동하지 않습니다.");
    }
};

// [1] 문진 시작 함수
async function startConsultation() {
    const symptomInput = document.getElementById('userSymptom');
    userInitialSymptom = symptomInput.value.trim(); // 초기 증상 저장
    
    if (!userInitialSymptom) return alert("증상을 입력해 주세요.");

    chatHistory = `사용자 초기 증상: ${userInitialSymptom}\n`;
    document.getElementById('input-section').style.display = 'none';
    document.getElementById('chat-section').style.display = 'block';
    
    await getNextQuestion(); 
}

// [2] AI에게 다음 질문 요청
async function getNextQuestion() {
    updateProgressBar();
    const questionText = document.getElementById('question-text');
    const answerOptions = document.getElementById('answer-options');
    
    questionText.innerText = "상세 분석을 위해 추가 정보를 확인 중입니다...";
    answerOptions.innerHTML = ""; 

    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{
                    parts: [{ 
                        text: `${chatHistory}
                        위 증상을 바탕으로 감별 진단에 꼭 필요한 질문 1개를 던져라.
                        [응답 규칙]
                        1. 형식: 질문내용 @ 선택지1 # 선택지2 # 선택지3 # 선택지4
                        2. 선택지는 '네, 속이 울렁거려요'처럼 하나의 완성된 구절로 작성하라.` 
                    }]
                }]
            })
        });

        const data = await response.json();
        const aiResponse = data.candidates[0].content.parts[0].text;
        
        const cleanResponse = aiResponse.replace(/\n/g, "").trim();
        const [question, allOptions] = cleanResponse.split('@');
        
        questionText.innerText = question.replace(/[*#]/g, "").trim();

        const optList = allOptions.split('#').map(o => o.trim()).filter(o => o.length > 0);
        
        optList.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'opt-btn';
            btn.innerText = opt; 
            btn.onclick = () => handleAnswer(opt);
            answerOptions.appendChild(btn);
        });

    } catch (e) {
        console.error(e);
        alert("질문을 불러오는데 오류가 발생했습니다. 키를 확인해 주세요.");
    }
}

// [3] 답변 처리
async function handleAnswer(answer) {
    chatHistory += `단계 ${step} 답변: ${answer}\n`;
    step++;

    if (step <= 2) {
        await getNextQuestion(); 
    } else {
        document.getElementById('chat-section').style.display = 'none';
        document.getElementById('result-section').style.display = 'block';
        await finishAnalysis();
    }
}

// [4] 최종 리포트 생성
async function finishAnalysis() {
    const loader = document.getElementById('loader');
    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{
                    parts: [{ 
                        text: `너는 전문 보건의료 상담사다. 누적 기록:\n${chatHistory}
                        위 기록을 바탕으로 분석하되, '의심되는 증상과 관리법' 톤으로 작성하라.
                        1. [권장 진료과]: (이유와 함께 추천)
                        2. [의심되는 증상 및 대응]: (현재 가능성 있는 상태와 초기 대처법 리스트)
                        3. [주의 사항]: (긴급 징후)
                        4. [유튜브 키워드]: (가장 의심되는 핵심 증상명 1개만)
                        마지막 줄에 [진료과명]만 적어라.` 
                    }]
                }]
            })
        });

        const data = await response.json();
        const finalReport = data.candidates[0].content.parts[0].text;
        loader.style.display = 'none';
        displayFinalResult(finalReport);
    } catch (e) {
        alert("최종 분석 중 오류가 발생했습니다.");
    }
}

// [5] 결과 표시 및 가독성 개선
function displayFinalResult(report) {
    const commentDiv = document.getElementById('comment');
    commentDiv.innerHTML = ""; 

    const cleanReport = report.replace(/\*\*|\[|\]|\.\./g, "").trim();
    const sections = cleanReport.split(/\d\./); 
    
    const lines = cleanReport.split('\n').filter(l => l.trim() !== "");
    const lastLine = lines[lines.length - 1].trim();
    const recommendedDept = lastLine.includes(':') ? lastLine.split(':').pop().trim() : lastLine.replace(/[\[\]]/g, "").trim();

    for(let i=1; i<=3; i++) {
        if(sections[i]) {
            const card = document.createElement('div');
            card.className = `fortune-item ${i===1?'dept-card':i===2?'care-card':'warning-card'}`;
            const title = i===1?'🏥 권장 진료과':i===2?'✅ 의심 증상 및 대응':'🚨 긴급 내원 징후';
            
            let contentText = sections[i].trim();
            if(i === 3) contentText = contentText.replace(lastLine, "").trim();

            const listHTML = contentText.split('\n')
                .map(line => line.trim())
                .filter(line => line.length > 0)
                .map(line => `<li>${line.replace(/^[*-]\s*/, "")}</li>`)
                .join('');

            card.innerHTML = `<h3>${title}</h3><ul style="margin:0; padding-left:20px;">${listHTML}</ul>`;
            commentDiv.appendChild(card);
        }
    }

    // 유튜브 키워드 결정 (AI 키워드 우선, 실패 시 초기 증상 사용)
    let ytKeyword = userInitialSymptom;
    if(sections[4]) {
        const aiKeyword = sections[4].split('\n')[0].replace("유튜브 키워드:", "").trim();
        if(aiKeyword.length > 1) ytKeyword = aiKeyword;
    }
    
    addYoutubeLink(ytKeyword, recommendedDept);
    addHospitalMapLink(recommendedDept);
}

function updateProgressBar() {
    const bar = document.getElementById('progress-bar');
    if(bar) bar.style.width = (step === 1) ? "33%" : "66%";
}

function addYoutubeLink(keyword, dept) {
    const commentDiv = document.getElementById('comment');
    // 검색어 조합 최적화: "진료과 + 키워드 + 원인과 관리법"
    const searchKeyword = `${dept} 전문의가 알려주는 ${keyword} 원인과 관리법`;
    const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(searchKeyword)}`;
    
    const videoBox = document.createElement('div');
    videoBox.className = 'fortune-item video-card';
    videoBox.style.borderLeft = "10px solid #ff0000";
    videoBox.innerHTML = `
        <h3 style="color:#d32f2f;">🎥 맞춤 가이드 영상</h3>
        <p style="margin-bottom:15px;">전문가가 설명하는 <strong>'${keyword}'</strong> 관련 정보를 확인해 보세요.</p>
        <button onclick="window.open('${youtubeUrl}')" class="main-btn" style="background:#d32f2f; color:white; border:none; padding:12px; border-radius:10px; cursor:pointer; width:100%; font-weight:bold;">영상 시청하기</button>`;
    commentDiv.appendChild(videoBox);
}

function addHospitalMapLink(dept) {
    const commentDiv = document.getElementById('comment');
    const mapUrl = `https://map.kakao.com/?q=${encodeURIComponent("주변 " + dept)}`;
    const mapBox = document.createElement('div');
    mapBox.className = 'fortune-item map-card';
    mapBox.innerHTML = `
        <h3 style="color:#1976d2;">📍 가까운 병원 찾기</h3>
        <button onclick="window.open('${mapUrl}')" class="main-btn" style="background:#1976d2; color:white; border:none; padding:12px; border-radius:10px; cursor:pointer; width:100%; font-weight:bold;">내 주변 ${dept} 보기</button>`;
    commentDiv.appendChild(mapBox);
}

function generateHealthCard() {
    document.getElementById('result-section').style.display = 'none';
    document.getElementById('talisman-section').style.display = 'block';
    const canvas = document.getElementById('talismanCanvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 400; canvas.height = 600;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 400, 600);
    ctx.strokeStyle = "#1976d2"; ctx.lineWidth = 10; ctx.strokeRect(20, 20, 360, 560);
    ctx.textAlign = "center"; ctx.fillStyle = "#1976d2";
    ctx.font = "bold 30px sans-serif"; ctx.fillText("디지털 건강 처방전", 200, 100);
    ctx.font = "bold 150px sans-serif"; ctx.fillText("✚", 200, 350);
}