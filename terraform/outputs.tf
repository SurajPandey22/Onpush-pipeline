output "instance_id" {
  description = "EC2 instance ID of the OnePush VM"
  value       = aws_instance.onepush_vm.id
}

output "public_ip" {
  description = "Public IPv4 address of the OnePush VM"
  value       = aws_instance.onepush_vm.public_ip
}

output "public_dns" {
  description = "Public DNS hostname of the OnePush VM"
  value       = aws_instance.onepush_vm.public_dns
}

output "health_url" {
  description = "HTTP health check URL monitored by Nagios"
  value       = "http://${aws_instance.onepush_vm.public_ip}/health"
}
