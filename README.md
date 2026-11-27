# OnePush — Single-Push CI/CD, IaC, Configuration & Monitoring Pipeline

OnePush is a minimal, fully idempotent DevOps pipeline where a single `git push` triggers **Jenkins** to build and publish a containerized Node.js service, provision an AWS free-tier VM with Terraform, converge system configuration via Puppet, and monitor `/health` with Nagios.

---

## 1. Problem Statement

Manual deployments ("SSH into a server, install packages by hand, run a container, and forget to monitor it") are slow, error-prone, and produce snowflake servers that drift over time. Even simple projects need repeatable infrastructure provisioning, declarative host configuration, automated container delivery, and active health alerting—without the operational overhead of Kubernetes or heavyweight orchestration stacks.

**OnePush** solves this with five focused tools wired together cleanly so that every `git push` safely converges infrastructure, runtime state, and health monitoring on a single VM.

---

## 2. Architecture

```text
  Developer
      │
      │  git push origin main
      ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           Jenkins Pipeline                              │
│                                                                         │
│  1. Build & Push Image ──► Docker Hub (<user>/onepush-app:<tag>)        │
│  2. Terraform Apply    ──► AWS EC2 (t2.micro) + SG (22, 80, 5666)       │
│  3. SCP + SSH          ──► puppet apply /tmp/site.pp                    │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ SSH (port 22) + Puppet
                                   ▼
                     ┌─────────────────────────────┐
                     │     AWS EC2 (Ubuntu 22.04)  │
                     │     SG Ports: 22, 80, 5666  │
                     │                             │
                     │  • Docker Container         │
                     │    Node.js (:5000 -> :80)   │
                     │    GET /health -> 200 "OK"  │
                     │                             │
                     │  • Nagios NRPE Agent        │
                     │    (:5666) check_http       │
                     └──────────────┬──────────────┘
                                    │
         HTTP :80 (/health)         │  (or NRPE :5666)
         ◄──────────────────────────┴──────────────────────────┐
                                                               │
                                                  ┌────────────┴──────────┐
                                                  │     Nagios Server     │
                                                  │  nagios/webapp.cfg    │
                                                  │  Alerts on DOWN/CRIT  │
                                                  └───────────────────────┘
```

---

## 3. Tools Used & Roles

| Tool | Role |
| :--- | :--- |
| **Jenkins** | Automates build, image push, Terraform provisioning, and Puppet execution via `Jenkinsfile`. |
| **Docker** | Packages the Node.js microservice (`GET /health` -> `200 OK`) into a portable container image. |
| **Terraform** | Provisions one AWS `t2.micro` Ubuntu VM and a security group opening ports `22`, `80`, and `5666`. |
| **Puppet** | Idempotently installs Docker, runs the app container with `--restart always`, and configures Nagios NRPE. |
| **Nagios** | Monitors the VM host and polls `/health` to fire alerts when the application goes down. |

---

## 4. How to Run

### Option A: Local Stack (Docker Compose)
```powershell
docker compose up --build -d
```
- **App Dashboard:** `http://localhost:3000/`
- **Health Endpoint:** `http://localhost:3000/health`
- **Nagios Web UI:** `http://localhost:8081/nagios/` (login: `nagiosadmin` / `nagios`)

### Option B: Full Jenkins + AWS Pipeline
1. **Docker Hub**: Create a repository named `onepush-app` and generate an Access Token.
2. **AWS Account**:
   - Create an IAM user with EC2 & VPC permissions and generate Access Keys.
   - Create an EC2 Key Pair (e.g., `onepush-key`) and download the `.pem` private key.
3. **Jenkins Credentials** (`Manage Jenkins -> Credentials`):
   - `DOCKERHUB_USERNAME` (Secret text)
   - `DOCKERHUB_TOKEN` (Secret text)
   - `AWS_ACCESS_KEY_ID` (Secret text)
   - `AWS_SECRET_ACCESS_KEY` (Secret text)
   - `AWS_KEY_PAIR_NAME` (Secret text)
   - `EC2_SSH_PRIVATE_KEY` (SSH Username with private key)
   - `NAGIOS_SERVER_IP` (Secret text)
4. **Create Jenkins Pipeline Job** pointing to this repository's `Jenkinsfile` and trigger a build (or webhook on `git push`).

### Tear Down (`terraform destroy`) to Avoid Charges
Run the Jenkins job with the `DESTROY` parameter checked, or run locally:
```bash
cd terraform
terraform init
terraform destroy -auto-approve -var="key_name=<YOUR_AWS_KEY_PAIR_NAME>"
```

---

## 5. How to Verify It Works (4 Checks)

1. **Terraform**: `cd terraform && terraform output` confirms `public_ip` and `health_url`.
2. **Puppet**: Re-running `puppet apply --detailed-exitcodes /tmp/site.pp` exits `0` (idempotent).
3. **Docker**: `curl -i http://<VM_IP>/health` returns `200 OK` with body `OK`.
4. **Nagios**: Nagios Web UI shows `onepush-app` **UP** and `OnePush Node.js /health Check` **OK** (green).

---

## 6. How to Simulate a Crash & Test Nagios Alerting

```bash
docker stop onepush-app
# Wait ~1-3 minutes for Nagios to transition to CRITICAL and trigger alert
docker start onepush-app
```

---

## 7. What I Learned

- **Stateless CI vs. Stateful IaC**: Importing existing AWS resources before `terraform apply` keeps Jenkins re-runs idempotent without duplicating VMs.
- **True Idempotency Across Layers**: Puppet's `--detailed-exitcodes` (`0` = no-op, `2` = converged) and `docker inspect` guards let the pipeline re-run safely while rolling out new image tags.
- **Nagios CGI Authorization**: Nagios `cgi.cfg` authorizes `nagiosadmin` by default and reads drop-in configs from `conf.d/`.

---

## 8. Resume Bullet

- Engineered **OnePush**, an idempotent Jenkins CI/CD pipeline automating Docker builds for a Node.js service, AWS EC2 provisioning via Terraform, and Puppet configuration management.
- Integrated Nagios host and `/health` endpoint monitoring with NRPE over locked-down security groups, cutting manual deployment steps to a single `git push` with automated outage alerting.
