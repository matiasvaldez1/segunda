# Sirve esta carpeta en http://localhost y abre el navegador. Usa el Perl que trae macOS, sin instalar nada.
use strict;
use warnings;
use Cwd qw(abs_path);
use IO::Socket::INET;

$| = 1;
$SIG{PIPE} = 'IGNORE';
$SIG{CHLD} = 'IGNORE';

my $root = abs_path('.');
my $base = '/segunda/';
my $quiet = grep { $_ eq '--sin-navegador' } @ARGV;
my %types = (
  html => 'text/html; charset=utf-8', js => 'text/javascript; charset=utf-8', mjs => 'text/javascript; charset=utf-8',
  css => 'text/css; charset=utf-8', json => 'application/json', png => 'image/png', ico => 'image/x-icon', ttf => 'font/ttf',
);

sub open_app { system('open', $_[0]) unless $quiet }

sub is_app {
  my $socket = IO::Socket::INET->new(PeerAddr => '127.0.0.1', PeerPort => $_[0], Timeout => 2) or return 0;
  $socket->print("GET $base HTTP/1.0\r\nHost: localhost\r\n\r\n");
  local $SIG{ALRM} = sub { die };
  my $page = eval { alarm 3; local $/; my $text = <$socket>; alarm 0; $text };
  alarm 0;
  return ($page // '') =~ m{<title>segunda\.</title>};
}

sub reply {
  my ($client, $status, $type, $body, $head, $extra) = @_;
  my $length = length $body;
  print {$client} "HTTP/1.1 $status\r\nContent-Type: $type\r\nContent-Length: $length\r\nCache-Control: no-cache\r\nConnection: close\r\n",
    $extra // '', "\r\n", $head ? '' : $body;
}

sub answer {
  my ($client) = @_;
  alarm 15;
  my $line = <$client> // return;
  while (my $header = <$client>) { last if $header =~ /^\r?\n$/ }
  my ($method, $path) = $line =~ m{^(GET|HEAD) ([^ ?]*)} or return reply($client, '405 Method Not Allowed', 'text/plain', '');
  my $head = $method eq 'HEAD';
  $path =~ s/%([0-9A-Fa-f]{2})/chr hex $1/ge;
  return reply($client, '302 Found', 'text/plain', '', $head, "Location: $base\r\n") if index($path, $base) != 0;
  return reply($client, '403 Forbidden', 'text/plain', '', $head) if $path =~ m{\.\.|\\|\0};
  my $file = "$root/" . substr($path, length $base);
  unless (-f $file) {
    # Una pantalla de la app, y no un archivo que falta.
    return reply($client, '404 Not Found', 'text/plain', '', $head) if $path =~ m{\.[^/]+$};
    $file = "$root/index.html";
  }
  open my $in, '<:raw', $file or return reply($client, '404 Not Found', 'text/plain', '', $head);
  my $body = do { local $/; <$in> };
  my ($extension) = $file =~ /\.([^.\/]+)$/;
  reply($client, '200 OK', $types{lc($extension // '')} // 'application/octet-stream', $body, $head);
}

my ($server, $url);
for my $port (8123 .. 8132) {
  $url = "http://localhost:$port$base";
  $server = IO::Socket::INET->new(LocalAddr => '127.0.0.1', LocalPort => $port, Listen => 50, ReuseAddr => $^O eq 'darwin') and last;
  if (is_app($port)) {
    print "\n  segunda. ya estaba abierta en $url\n";
    open_app($url);
    exit 0;
  }
}
unless ($server) {
  print "\n  No hay ningún puerto libre entre 8123 y 8132. Reiniciá la compu y probá de nuevo.\n";
  exit 1;
}

print "\n  segunda. está abierta en $url\n";
print "  Dejá esta ventana abierta mientras la usás. Para cerrarla, cerrá la ventana.\n";
print "  Las calles del mapa necesitan internet. Lo demás anda sin conexión.\n\n";
open_app($url);

while (1) {
  my $client = $server->accept or next;
  my $child = fork;
  if (defined $child && $child == 0) {
    binmode $client;
    eval { answer($client) };
    close $client;
    exit 0;
  }
  close $client;
}
