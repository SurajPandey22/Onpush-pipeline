$docker_image = $facts['docker_image'] ? {
  undef   => 'onepush/onepush-app:latest',
  ''      => 'onepush/onepush-app:latest',
  default => $facts['docker_image'],
}

$nagios_server_ip = $facts['nagios_server_ip'] ? {
  undef   => '',
  default => $facts['nagios_server_ip'],
}

exec { 'apt_update':
  command => '/usr/bin/apt-get update -y',
  unless  => '/usr/bin/dpkg -s docker.io nagios-nrpe-server monitoring-plugins-basic >/dev/null 2>&1',
}

package { 'docker.io':
  ensure  => installed,
  require => Exec['apt_update'],
}

service { 'docker':
  ensure  => running,
  enable  => true,
  require => Package['docker.io'],
}

exec { 'pull_onepush_image':
  command => "/usr/bin/docker pull ${docker_image}",
  require => Service['docker'],
}

exec { 'run_onepush_container':
  command => "/bin/sh -c '/usr/bin/docker rm -f onepush-app >/dev/null 2>&1 || true; /usr/bin/docker run -d --name onepush-app --restart always -p 80:5000 ${docker_image}'",
  unless  => "/usr/bin/docker inspect -f '{{.Config.Image}}:{{.State.Running}}' onepush-app 2>/dev/null | /bin/grep -Fqx '${docker_image}:true'",
  require => Exec['pull_onepush_image'],
}

package { ['nagios-nrpe-server', 'monitoring-plugins-basic']:
  ensure  => installed,
  require => Exec['apt_update'],
}

file { '/etc/nagios/nrpe.d/onepush.cfg':
  ensure  => file,
  owner   => 'root',
  group   => 'root',
  mode    => '0644',
  content => "command[check_onepush_health]=/usr/lib/nagios/plugins/check_http -H 127.0.0.1 -p 80 -u /health -e \"200 OK\"\n",
  require => Package['nagios-nrpe-server', 'monitoring-plugins-basic'],
  notify  => Service['nagios-nrpe-server'],
}

if $nagios_server_ip != '' {
  exec { 'configure_nrpe_allowed_hosts':
    command => "/bin/sed -i 's|^allowed_hosts=.*|allowed_hosts=127.0.0.1,::1,${nagios_server_ip}|' /etc/nagios/nrpe.cfg",
    unless  => "/bin/grep -qx 'allowed_hosts=127.0.0.1,::1,${nagios_server_ip}' /etc/nagios/nrpe.cfg",
    require => Package['nagios-nrpe-server'],
    notify  => Service['nagios-nrpe-server'],
  }
}

service { 'nagios-nrpe-server':
  ensure  => running,
  enable  => true,
  require => File['/etc/nagios/nrpe.d/onepush.cfg'],
}
