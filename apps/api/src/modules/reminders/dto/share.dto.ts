import { ApiProperty } from '@nestjs/swagger';

export class ShareDto {
  @ApiProperty({ description: 'The message, in Portuguese' })
  text!: string;

  @ApiProperty({ format: 'uri', description: '`https://wa.me/<digits>?text=<message>`' })
  whatsappUrl!: string;
}
