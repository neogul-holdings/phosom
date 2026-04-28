pipeline {
    agent any

    environment {
        SERVER_HOST    = "k14f201.p.ssafy.io"
        MATTERMOST_URL = credentials('PHOSOM_MM_WEBHOOK_JENKINS')
        SSH_KEY_ID     = "phosom-ec2-key"
        REPO_PATH      = "/home/ubuntu/S14P31F201"
        INFRA_PATH     = "/home/ubuntu/infra"
    }

    stages {

        stage('1. Checkout') {
            steps {
                script {
                    def isMR = env.gitlabActionType == 'MERGE'
                    if (isMR && env.gitlabSourceBranch) {
                        checkout([
                            $class: 'GitSCM',
                            branches: [[name: "origin/${env.gitlabSourceBranch}"]],
                            userRemoteConfigs: [[
                                url: 'https://lab.ssafy.com/s14-final/S14P31F201.git',
                                credentialsId: 'gitlab-login-token'
                            ]]
                        ])
                    } else {
                        checkout scm
                    }
                }
            }
        }

        stage('2. Detect Changes') {
            steps {
                script {
                    def isMR = env.gitlabActionType == 'MERGE' || env.CHANGE_ID != null
                    def diffRange

                    if (isMR) {
                        def target = env.gitlabTargetBranch ?: env.CHANGE_TARGET ?: 'develop'
                        def source = env.gitlabSourceBranch ?: env.CHANGE_BRANCH
                        
                        withCredentials([gitUsernamePassword(credentialsId: 'gitlab-login-token')]) {
                            sh "git fetch origin ${target}"
                            
                            if (source) {
                                sh "git fetch origin ${source}"
                                diffRange = "origin/${target}...origin/${source}"
                                echo "Trigger: MR (${source} → ${target})"
                            } else {
                                diffRange = "origin/${target}...HEAD"
                                echo "Trigger: MR (target: ${target}, source unknown)"
                            }
                        }
                    } else {
                        diffRange = "HEAD^1 HEAD"
                        echo "Trigger: PUSH"
                    }

                    echo "Diff range: ${diffRange}"

                    def changes = sh(
                        script: "git diff --name-only ${diffRange}",
                        returnStdout: true
                    ).trim()

                    echo "Changed files:\n${changes}"

                    env.BACKEND_CHANGED = changes.contains("backend/") ? "true" : "false"
                    env.WEB_CHANGED     = changes.contains("web/")     ? "true" : "false"
                    env.INFRA_CHANGED   = changes.contains("infra/")   ? "true" : "false"
                    env.NOTIFY_CHANGED  = changes.contains("notify-server/") ? "true" : "false"
                    env.SCRIPTS_CHANGED = changes.contains("scripts/")       ? "true" : "false"

                    echo "Backend changed: ${env.BACKEND_CHANGED}"
                    echo "Web changed: ${env.WEB_CHANGED}"
                    echo "Infra changed: ${env.INFRA_CHANGED}"
                    echo "Notify changed: ${env.NOTIFY_CHANGED}"
                    echo "Scripts changed: ${env.SCRIPTS_CHANGED}"
                }
            }
        }

        stage('3. Build (CI)') {
            parallel {
                stage('Build Backend') {
                    when { expression { env.BACKEND_CHANGED == "true" } }
                    steps {
                        dir('backend') {
                            sh "chmod +x gradlew"
                            sh "./gradlew clean build -x test"
                        }
                    }
                }
                stage('Build Web') {
                    when { expression { env.WEB_CHANGED == "true" } }
                    steps {
                        dir('web') {
                            withCredentials([file(credentialsId: 'env-prod', variable: 'ENV_FILE')]) {
                                sh '''
                                    sed -i 's/\r$//' "$ENV_FILE"
                                    
                                    set -a
                                    . "$ENV_FILE"
                                    set +a
                                    
                                    LOCK_HASH=$(sha256sum package-lock.json | cut -d' ' -f1)
                                    CACHE_FILE=".npm-cache-hash"

                                    if [ -f "$CACHE_FILE" ] && [ "$(cat $CACHE_FILE)" = "$LOCK_HASH" ] && [ -d "node_modules" ]; then
                                        echo "✅ package-lock.json 변경 없음, npm ci 스킵 (cached)"
                                    else
                                        echo "📦 package-lock.json 변경됨, npm ci 실행"
                                        npm ci --prefer-offline --no-audit
                                        echo "$LOCK_HASH" > "$CACHE_FILE"
                                    fi
                                    
                                    npm run build
                                '''
                            }
                        }
                    }
                }
            }
        }

        stage('4. Deploy (CD)') {
           when {
                allOf {
                    expression { env.gitlabBranch == 'develop' && env.gitlabActionType == 'PUSH' }
                    expression { env.BACKEND_CHANGED == "true" || env.WEB_CHANGED == "true" || env.INFRA_CHANGED == "true" || env.NOTIFY_CHANGED == "true" || env.SCRIPTS_CHANGED == "true" }
                }
            }
            steps {
                script {
                    sshagent(credentials: [env.SSH_KEY_ID]) {
                        sh """
                            ssh -o StrictHostKeyChecking=no ubuntu@${SERVER_HOST} '
                                set -euo pipefail

                                echo "[1/3] 코드 최신화 중..."
                                cd ${REPO_PATH}
                                BEFORE=\$(git rev-parse HEAD)
                                git pull origin develop
                                AFTER=\$(git rev-parse HEAD)
                                echo "Before commit: \$BEFORE"
                                echo "After commit:  \$AFTER"

                                echo "[2/3] infra 변경 확인..."
                                if [ "${env.INFRA_CHANGED}" == "true" ]; then
                                    echo "infra 설정 반영 중..."
                                    cp ${REPO_PATH}/infra/docker-compose.prod.yml ${INFRA_PATH}/
                                    cp -r ${REPO_PATH}/infra/nginx/. ${INFRA_PATH}/nginx/
                                    docker compose -f ${INFRA_PATH}/docker-compose.prod.yml --env-file ${INFRA_PATH}/.env.prod up -d --force-recreate nginx
                                    echo "Nginx 재시작 완료, 변경 감지된 다른 서비스도 갱신..."
                                    docker compose -f ${INFRA_PATH}/docker-compose.prod.yml --env-file ${INFRA_PATH}/.env.prod up -d
                                    echo "infra 반영 완료!"
                                fi

                                echo "[2.5/3] notify-server 변경 확인..."
                                if [ "${env.NOTIFY_CHANGED}" == "true" ]; then
                                    echo "notify-server 재빌드 중..."
                                    docker compose -f ${INFRA_PATH}/docker-compose.prod.yml --env-file ${INFRA_PATH}/.env.prod up -d --build notify-server
                                    echo "notify-server 반영 완료!"
                                fi

                                echo "[3/3] 배포 스크립트 실행 중..."
                                if [ "${env.BACKEND_CHANGED}" == "true" ] || [ "${env.WEB_CHANGED}" == "true" ]; then
                                    chmod +x ${REPO_PATH}/scripts/deploy.sh
                                    REPO_PATH=${REPO_PATH} INFRA_PATH=${INFRA_PATH} bash ${REPO_PATH}/scripts/deploy.sh
                                fi
                            '
                        """
                    }
                }
            }
        }
    }

    post {
        success {
            script {
                sendMattermostAlert('성공', 'good', '✅')
            }
        }
        failure {
            script {
                sendMattermostAlert('실패', 'danger', '❌')
            }
        }
    }
}

def sendMattermostAlert(String status, String colorCode, String icon) {
    def currentBranch = env.gitlabBranch ?: env.GIT_BRANCH?.replace("origin/", "") ?: env.BRANCH_NAME ?: "알 수 없음"
    def author    = "알 수 없음"
    def commitMsg = "알 수 없음"

    try {
        author    = sh(script: "git show -s --format='%an' HEAD", returnStdout: true).trim()
        commitMsg = sh(script: "git show -s --format='%s' HEAD", returnStdout: true).trim()
    } catch (e) {
        echo "Git 정보를 가져오지 못했습니다."
    }

    def actionType = (currentBranch == 'develop') ? '배포(CD)' : '빌드(CI)'

    def mmMessage = "${icon} **[${actionType} ${status}] PHOSOM**\n" +
                    "**작성자**: ${author}\n" +
                    "**브랜치**: ${currentBranch}\n" +
                    "**커밋**: ${commitMsg}\n" +
                    "🔗 [상세 로그 확인하기](${env.BUILD_URL}console)"

    mattermostSend(
        endpoint: env.MATTERMOST_URL,
        color: colorCode,
        message: mmMessage
    )
}