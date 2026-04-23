pipeline {
    agent any

    environment {
        GITLAB_REGISTRY = "lab.ssafy.com:5050"
        PROJECT_PATH    = "s14-final/s14p31f201"
        MATTERMOST_URL  = credentials('PHOSOM_MM_WEBHOOK_JENKINS')

        BACKEND_IMAGE   = "${GITLAB_REGISTRY}/${PROJECT_PATH}/backend"
        WEB_IMAGE       = "${GITLAB_REGISTRY}/${PROJECT_PATH}/web"
        IMAGE_TAG       = "${env.BUILD_NUMBER}"
    }

    stages {

        stage('1. Checkout') {
            steps {
                checkout scm
            }
        }

        stage('2. Detect Changes') {
            steps {
                script {
                    def changes = sh(
                        script: "git diff --name-only HEAD^1 HEAD",
                        returnStdout: true
                    ).trim()

                    env.BACKEND_CHANGED = changes.contains("backend/") ? "true" : "false"
                    env.WEB_CHANGED     = changes.contains("web/")     ? "true" : "false"

                    echo "Backend changed: ${env.BACKEND_CHANGED}"
                    echo "Web changed: ${env.WEB_CHANGED}"
                }
            }
        }

        stage('3. Build') {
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
                            sh "npm install"
                            sh "npm run build"
                        }
                    }
                }
            }
        }

        stage('4. Docker Build & Push') {
            when { 
                expression { env.gitlabBranch == 'develop' || env.GIT_BRANCH?.contains('develop') }
             }
            steps {
                script {
                    withCredentials([usernamePassword(
                        credentialsId: 'gitlab-registry-credentials',
                        usernameVariable: 'REGISTRY_USER',
                        passwordVariable: 'REGISTRY_PASS'
                    )]) {
                        sh 'echo ${REGISTRY_PASS} | docker login ${GITLAB_REGISTRY} -u ${REGISTRY_USER} --password-stdin'

                        if (env.BACKEND_CHANGED == "true") {
                            sh "docker build -t ${BACKEND_IMAGE}:${IMAGE_TAG} ./backend"
                            sh "docker push ${BACKEND_IMAGE}:${IMAGE_TAG}"
                        }

                        if (env.WEB_CHANGED == "true") {
                            sh "docker build -t ${WEB_IMAGE}:${IMAGE_TAG} ./web"
                            sh "docker push ${WEB_IMAGE}:${IMAGE_TAG}"
                        }
                    }
                }
            }
        }

        stage('5. Deploy (Blue/Green)') {
            when {
                allOf {
                    expression { env.gitlabBranch == 'develop' || env.GIT_BRANCH?.contains('develop') }
                    expression { env.BACKEND_CHANGED == "true" || env.WEB_CHANGED == "true" }
                }
            }
            steps {
                script {
                    def author    = sh(script: "git show -s --format='%an' HEAD", returnStdout: true).trim()
                    def commitMsg = sh(script: "git show -s --format='%s' HEAD", returnStdout: true).trim()

                    mattermostSend(
                        endpoint: env.MATTERMOST_URL,
                        message: "🚀 **[배포 시작] PHOSOM**\n**작성자**: ${author}\n**브랜치**: ${env.BRANCH_NAME}\n**커밋**: ${commitMsg}"
                    )

                    withCredentials([file(credentialsId: 'env-prod', variable: 'ENV_FILE')]) {
                        sh "cp $ENV_FILE /home/ubuntu/infra/.env.prod"
                    }

                    sh "IMAGE_TAG=${IMAGE_TAG} BACKEND_IMAGE=${BACKEND_IMAGE} WEB_IMAGE=${WEB_IMAGE} bash ./scripts/deploy.sh"
                }
            }
        }
    }

    post {
        success {
            script {
                def currentBranch = env.gitlabBranch ?: env.GIT_BRANCH?.replace("origin/", "") ?: "알 수 없음"
                
                if (currentBranch == 'develop') {
                    def author    = sh(script: "git show -s --format='%an' HEAD", returnStdout: true).trim()
                    def commitMsg = sh(script: "git show -s --format='%s' HEAD", returnStdout: true).trim()

                    def actionType = (currentBranch == 'develop') ? '배포(CD)' : '빌드(CI)'

                    def mmMessage = "✅ **[${actionType} 성공] PHOSOM**\n" +
                                    "**작성자**: ${author}\n" +
                                    "**브랜치**: ${currentBranch}\n" +
                                    "**커밋**: ${commitMsg}\n" +
                                    "🔗 [빌드 로그 보러가기](${env.BUILD_URL}console)"

                    mattermostSend(
                        endpoint: env.MATTERMOST_URL,
                        color: 'good',
                        message: mmMessage
                    )
                }
            }
        }
        failure {
            script {
                def currentBranch = env.gitlabBranch ?: env.GIT_BRANCH?.replace("origin/", "") ?: "알 수 없음"
                def author = "알 수 없음"
                def commitMsg = "알 수 없음"
                try {
                    author    = sh(script: "git show -s --format='%an' HEAD", returnStdout: true).trim()
                    commitMsg = sh(script: "git show -s --format='%s' HEAD", returnStdout: true).trim()
                } catch (e) {
                    echo "Git 정보를 가져오지 못했습니다."
                }

                 def actionType = (currentBranch == 'develop') ? '배포(CD)' : '빌드(CI)'

                def mmMessage = "❌ **[${actionType} 실패] PHOSOM 비상!**\n" +
                                "**작성자**: ${author}\n" +
                                "**브랜치**: ${currentBranch}\n" +
                                "**커밋**: ${commitMsg}\n" +
                                "🔗 [상세 로그 확인하기](${env.BUILD_URL}console)"

                mattermostSend(
                    endpoint: env.MATTERMOST_URL,
                    color: 'danger',
                    message: mmMessage
                )
            }
        }
    }
}