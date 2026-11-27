variable "project_name" {
  description = "Prefix for OnePush AWS resources"
  type        = string
  default     = "onepush"
}

variable "aws_region" {
  description = "AWS region to deploy the VM into"
  type        = string
  default     = "us-east-1"
}

variable "instance_type" {
  description = "EC2 instance type (defaults to AWS free-tier t2.micro)"
  type        = string
  default     = "t2.micro"
}

variable "key_name" {
  description = "Name of an existing AWS EC2 Key Pair (passed via TF_VAR_key_name from GitHub Secrets)"
  type        = string
}

variable "ssh_cidr" {
  description = "CIDR block permitted to SSH into the VM (port 22)"
  type        = string
  default     = "0.0.0.0/0"
}

variable "nagios_cidr" {
  description = "CIDR block permitted to query NRPE (port 5666); restrict to Nagios server /32 in production"
  type        = string
  default     = "0.0.0.0/0"
}
