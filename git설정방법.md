# VS-CODE 깃허브 저장소 연동 방법

<img width="100%"  alt="image" src="https://github.com/user-attachments/assets/d6378018-26b2-44cb-977e-cb4bd98254f3" />


1. Git 저장소 초기화  
git init

2. 파일 스테이징 및 첫 커밋  
git add .
git commit -m "Initial commit: SimpleSTT app"

3. 원격 저장소 연결  
git remote add origin https://github.com/simpleego/Dandy.git

4. 기본 브랜치명 확인/설정 (보통 main 사용)  
git branch -M main

5. 푸시  
git push -u origin main

## 참고
원격 저장소가 이미 README 등으로 초기화되어 있다면 (Dandy 레포를 만들 때 "Add a README" 체크했다면) 4번 대신 아래처럼 먼저 받아온 뒤 병합해야 합니다:

## git pull origin main --allow-unrelated-histories  
> 인증: GitHub는 더 이상 비밀번호 로그인을 지원하지 않으므로, 푸시 시 로그인 창이 뜨면 Personal Access Token(PAT) 또는 GitHub CLI(gh auth login)로 인증해야 합니다. .gitignore: 지금은 index.html, ANALYSIS.md 정도만 있어서 큰 문제는 없지만, 나중에 node_modules, .env 등이 생기면 커밋 전에 .gitignore부터 추가하는 걸 권장드립니다.
