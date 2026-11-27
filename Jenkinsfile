pipeline {

    agent any

    environment {
        DOCKERHUB_USERNAME    = credentials('DOCKERHUB_USERNAME')
        DOCKERHUB_TOKEN       = credentials('DOCKERHUB_TOKEN')
        AWS_ACCESS_KEY_ID     = credentials('AWS_ACCESS_KEY_ID')
        AWS_SECRET_ACCESS_KEY = credentials('AWS_SECRET_ACCESS_KEY')
        AWS_REGION            = "${params.AWS_REGION ?: 'us-east-1'}"
        AWS_KEY_PAIR_NAME     = credentials('AWS_KEY_PAIR_NAME')
        NAGIOS_SERVER_IP      = credentials('NAGIOS_SERVER_IP')
        IMAGE_NAME            = "${DOCKERHUB_USERNAME}/onepush-app"
        IMAGE_TAG             = "${env.BUILD_NUMBER}-${env.GIT_COMMIT?.take(7) ?: 'latest'}"
    }

    parameters {
        string(name: 'AWS_REGION', defaultValue: 'us-east-1', description: 'AWS region to deploy into')
        booleanParam(name: 'DESTROY', defaultValue: false, description: 'Set true to run terraform destroy instead of apply')
    }

    options {
        disableConcurrentBuilds()
        timeout(time: 30, unit: 'MINUTES')
        timestamps()
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                echo "Building commit: ${env.GIT_COMMIT}"
            }
        }

        stage('Build & Push Docker Image') {
            steps {
                script {
                    sh """
                        echo "${DOCKERHUB_TOKEN}" | docker login -u "${DOCKERHUB_USERNAME}" --password-stdin
                        docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest ./app
                        docker push ${IMAGE_NAME}:${IMAGE_TAG}
                        docker push ${IMAGE_NAME}:latest
                        docker logout
                    """
                }
            }
        }

        stage('Terraform Provision') {
            when { expression { !params.DESTROY } }
            steps {
                withCredentials([sshUserPrivateKey(credentialsId: 'EC2_SSH_PRIVATE_KEY', keyFileVariable: 'SSH_KEY_FILE')]) {
                    dir('terraform') {
                        sh """
                            terraform init -input=false

                            if ! terraform state show aws_security_group.onepush_sg >/dev/null 2>&1; then
                                SG_ID=\$(aws ec2 describe-security-groups \\
                                    --region ${AWS_REGION} \\
                                    --filters "Name=group-name,Values=onepush-sg" \\
                                    --query "SecurityGroups[0].GroupId" --output text)
                                if [ "\$SG_ID" != "None" ] && [ -n "\$SG_ID" ]; then
                                    terraform import aws_security_group.onepush_sg "\$SG_ID"
                                fi
                            fi

                            if ! terraform state show aws_instance.onepush_vm >/dev/null 2>&1; then
                                INSTANCE_ID=\$(aws ec2 describe-instances \\
                                    --region ${AWS_REGION} \\
                                    --filters "Name=tag:Name,Values=onepush-vm" \\
                                             "Name=instance-state-name,Values=pending,running,stopping,stopped" \\
                                    --query "Reservations[0].Instances[0].InstanceId" --output text)
                                if [ "\$INSTANCE_ID" != "None" ] && [ -n "\$INSTANCE_ID" ]; then
                                    terraform import aws_instance.onepush_vm "\$INSTANCE_ID"
                                fi
                            fi

                            terraform apply -auto-approve -input=false \\
                                -var="key_name=${AWS_KEY_PAIR_NAME}" \\
                                -var="aws_region=${AWS_REGION}"

                            echo "\$(terraform output -raw public_ip)" > ../vm_ip.txt
                        """
                    }
                }
            }
        }

        stage('Terraform Destroy') {
            when { expression { params.DESTROY } }
            steps {
                dir('terraform') {
                    sh """
                        terraform init -input=false
                        terraform destroy -auto-approve -input=false \\
                            -var="key_name=${AWS_KEY_PAIR_NAME}" \\
                            -var="aws_region=${AWS_REGION}"
                    """
                }
            }
        }

        stage('Wait for VM SSH') {
            when { expression { !params.DESTROY } }
            steps {
                withCredentials([sshUserPrivateKey(credentialsId: 'EC2_SSH_PRIVATE_KEY', keyFileVariable: 'SSH_KEY_FILE')]) {
                    script {
                        def vmIp = readFile('vm_ip.txt').trim()
                        sh """
                            chmod 600 "\$SSH_KEY_FILE"
                            for i in \$(seq 1 24); do
                                if ssh -i "\$SSH_KEY_FILE" -o StrictHostKeyChecking=accept-new \\
                                   -o ConnectTimeout=5 ubuntu@${vmIp} true 2>/dev/null; then
                                    echo "SSH ready on ${vmIp}"
                                    exit 0
                                fi
                                echo "Waiting for SSH... attempt \$i/24"
                                sleep 5
                            done
                            echo "SSH timed out on ${vmIp}"
                            exit 1
                        """
                    }
                }
            }
        }

        stage('Copy Puppet Manifest') {
            when { expression { !params.DESTROY } }
            steps {
                withCredentials([sshUserPrivateKey(credentialsId: 'EC2_SSH_PRIVATE_KEY', keyFileVariable: 'SSH_KEY_FILE')]) {
                    script {
                        def vmIp = readFile('vm_ip.txt').trim()
                        sh """
                            chmod 600 "\$SSH_KEY_FILE"
                            scp -i "\$SSH_KEY_FILE" -o StrictHostKeyChecking=accept-new \\
                                puppet/site.pp ubuntu@${vmIp}:/tmp/site.pp
                        """
                    }
                }
            }
        }

        stage('Puppet Apply') {
            when { expression { !params.DESTROY } }
            steps {
                withCredentials([sshUserPrivateKey(credentialsId: 'EC2_SSH_PRIVATE_KEY', keyFileVariable: 'SSH_KEY_FILE')]) {
                    script {
                        def vmIp = readFile('vm_ip.txt').trim()
                        def dockerImage = "${IMAGE_NAME}:${IMAGE_TAG}"
                        def nagiosIp    = env.NAGIOS_SERVER_IP ?: ''
                        sh """
                            chmod 600 "\$SSH_KEY_FILE"
                            ssh -i "\$SSH_KEY_FILE" -o StrictHostKeyChecking=accept-new ubuntu@${vmIp} \\
                                bash -s -- "${dockerImage}" "${nagiosIp}" <<'ENDSSH'
                            set -euo pipefail
                            DOCKER_IMAGE="\$1"
                            NAGIOS_IP="\${2:-}"
                            if command -v cloud-init >/dev/null 2>&1; then
                                sudo cloud-init status --wait || true
                            fi
                            if ! command -v puppet >/dev/null 2>&1; then
                                sudo apt-get update -y
                                sudo DEBIAN_FRONTEND=noninteractive apt-get install -y puppet
                            fi
                            set +e
                            sudo FACTER_docker_image="\$DOCKER_IMAGE" \\
                                 FACTER_nagios_server_ip="\$NAGIOS_IP" \\
                                 puppet apply --detailed-exitcodes /tmp/site.pp
                            rc=\$?
                            set -e
                            [ "\$rc" -eq 0 ] || [ "\$rc" -eq 2 ] || exit "\$rc"
ENDSSH
                        """
                    }
                }
            }
        }

        stage('Verify /health') {
            when { expression { !params.DESTROY } }
            steps {
                script {
                    def vmIp = readFile('vm_ip.txt').trim()
                    sh """
                        for i in \$(seq 1 10); do
                            BODY=\$(curl -fsS http://${vmIp}/health || true)
                            if [ "\$BODY" = "OK" ]; then
                                echo "Health check PASSED: http://${vmIp}/health -> 200 OK"
                                exit 0
                            fi
                            sleep 5
                        done
                        echo "Health check FAILED on http://${vmIp}/health"
                        exit 1
                    """
                }
            }
        }
    }

    post {
        always {
            sh 'docker rmi ${IMAGE_NAME}:${IMAGE_TAG} 2>/dev/null || true'
            cleanWs()
        }
        success {
            script {
                if (!params.DESTROY && fileExists('vm_ip.txt')) {
                    def vmIp = readFile('vm_ip.txt').trim()
                    echo "OnePush deployed! App: http://${vmIp}/health"
                }
            }
        }
        failure {
            echo "Pipeline failed. Check stage logs above."
        }
    }
}
