# Saca de cada conjuro solo las frases clave de su propio texto (nada inventado) -> datos/resumenes.js
# Uso (desde la carpeta app/): perl herramientas/resumenes.pl [ver]            escribe el archivo (y enseña los resúmenes)
#                                 perl herramientas/resumenes.pl num id id…        enseña las frases numeradas de esos conjuros
# resumenes-a-mano.txt: «id 0 2 3» = frases elegidas; «id - trozo» = trozo que se quita de esas frases
use utf8; use JSON::PP; binmode STDOUT,':utf8'; local $/;
open F,'<:raw','datos/srd.js' or die; my $x=<F>; $x=~s/^.*?window\.SRD = //s; $x=~s/;\s*$//s; my $d=JSON::PP->new->utf8->decode($x);
my (%man,%qui); open G,'<:raw:utf8','herramientas/resumenes-a-mano.txt' or die; my $t=<G>;
for (split /\r?\n/,$t) { if (/^(\S+) - (.+)$/) { push @{$qui{$1}},$2; next } my($id,@k)=split ' '; $man{$id}=\@k if $id }
sub plano { my $h=shift; $h=~s/<table.*?<\/table>/ /gs; $h=~s/<p class="srd-tabla-tit">.*?<\/p>//gs; $h=~s/<p>\s*<strong>(Con un espacio|Mejora de truco).*//s; $h=~s/<[^>]+>/ /g; $h=~s/\s+/ /g; $h=~s/ ([.,;:)])/$1/g; $h=~s/^ | $//g; $h }
sub frases { split /(?<=[a-záéíóúñ0-9»)³²][.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿«])/, shift }
my %ver=map{$_=>1}@ARGV[1..$#ARGV]; my %out; my %sin=map{$_=>1}keys %man; my $n=0;
for my $s (sort {$a->{id} cmp $b->{id}} @{$d->{conjuros}}) {
  my $t=plano($s->{html}); my $r; my @f=frases($t);
  if ($ARGV[0] eq 'num' && $ver{$s->{id}}) { my $c=0; print "#$s->{id}"; for my $i (0..$#f) { last if $c>1250; print " [$i] $f[$i]"; $c+=length $f[$i]; } print "\n"; }
  if ($man{$s->{id}}) { for (@{$man{$s->{id}}}) { print "MAL $s->{id} $_\n" if !defined $f[$_] } $r=join ' ',map{$f[$_]}@{$man{$s->{id}}}; delete $sin{$s->{id}}; }
  elsif (@f<=3 && length($t)<=300) { $r=$t }
  else {
    my @p; for my $i (0..$#f) { $_=$f[$i]; my $v=0; $v+=3 if /\dd\d+/; $v+=3 if /tirada de salvación de (Fue|Des|Con|Int|Sab|Car)/; $v+=2 if /ataque de conjuro/; $v+=1.5 if /estado de/; $v+=1 if /desventaja|ventaja|velocidad|CA\b|puntos de golpe/; $v-=1 if /^(Si |Cuando |Además|Al final|Puedes)/; $v=99 if !$i; push @p,[$i,$v,length]; }
    my $tam=0; my %el; for (sort {$b->[1]<=>$a->[1]||$a->[0]<=>$b->[0]} @p) { last if $_->[1]<1; next if $tam && $tam+$_->[2]>300; $el{$_->[0]}=1; $tam+=$_->[2]; }
    $r=join ' ',map{$f[$_]}sort{$a<=>$b}keys %el;
  }
  for my $q (@{$qui{$s->{id}}||[]}) { ($r=~s/\Q$q\E//) or print "MAL quitar $s->{id}: $q\n" }
  $r=~s/ \((?:consulta|por ejemplo|esto no|normalmente)[^)]*\)//g; $r=~s/; por ejemplo, [^.]*//g; $r=~s/, como se (?:muestra|describe|explica) [^.,;]*//g; $r=~s/\s+$//;
  print "SIN PUNTO $s->{id}: ".substr($r,-40)."\n" if $r!~/[.]$/;
  $out{$s->{id}}=$r; $n+=length $r; print +($man{$s->{id}}?'*':'')."$s->{id} [".length($t)."]: $r\n" if $ARGV[0] eq 'ver';
}
open O,'>:raw','datos/resumenes.js'; print O "// Frases clave de cada conjuro, tomadas de su propio texto del SRD 5.2.1 (CC BY 4.0). Generado con herramientas/resumenes.pl\nwindow.RESUMENES = ".JSON::PP->new->utf8->canonical->encode(\%out).";\n";
print "NO EXISTE $_\n" for keys %sin; print scalar(keys %out)," resúmenes, $n letras\n";
