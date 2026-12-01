import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/** Configuración › Superadmins: quién administra la plataforma. Nunca expone la clave ni el secreto del segundo factor. */
export class SuperadminDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'email' }) email: string;
  @ApiProperty() nombre: string;
  @ApiProperty({ description: 'false: desactivado, no puede ingresar' }) activo: boolean;
  @ApiProperty({ description: 'false: invitado que todavía no crea su clave' }) claveCreada: boolean;
  @ApiProperty({ description: 'Ya configuró su aplicación de autenticación' }) segundoFactor: boolean;
  @ApiProperty({ format: 'date-time', nullable: true }) ultimoIngreso: string | null;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
  @ApiProperty({ description: 'Es quien hace la consulta' }) actual: boolean;
}

export class SuperadminEntradaDto {
  @ApiProperty({ format: 'email' }) @IsEmail() @MaxLength(254) email: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(120) nombre: string;
}

export class SuperadminCambioDto {
  @ApiProperty({ description: 'false desactiva y cierra sus sesiones; true lo reactiva. Nadie puede desactivarse a sí mismo' })
  @IsBoolean()
  activo: boolean;
}

type SuperadminBd = {
  id: string;
  email: string;
  nombre: string;
  activo: boolean;
  hashClave: string | null;
  googleSub: string | null;
  totpSecretoCifrado: string | null;
  ultimoIngreso: Date | null;
  creadoEn: Date;
};

export function aSuperadminDto(u: SuperadminBd, actualId: string): SuperadminDto {
  return {
    id: u.id,
    email: u.email,
    nombre: u.nombre,
    activo: u.activo,
    claveCreada: Boolean(u.hashClave || u.googleSub),
    segundoFactor: Boolean(u.totpSecretoCifrado),
    ultimoIngreso: u.ultimoIngreso?.toISOString() ?? null,
    creadoEn: u.creadoEn.toISOString(),
    actual: u.id === actualId,
  };
}
