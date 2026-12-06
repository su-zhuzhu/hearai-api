import {
  Controller,
  Get,
  Logger,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { DictService } from './dict.service';
import { DictDto, DictPronDto } from './dto/dict.dto';

@Controller('api/dicts')
export class DictController {
  private readonly logger = new Logger(DictController.name);

  constructor(private readonly dictService: DictService) {}

  /**
   * 给这个词典里的单词打差评
   * @param word
   * @returns
   */
  @Post(':word/bad-feedback')
  async bad(@Param('word') encodedWord: string) {
    const word = Buffer.from(encodedWord, 'base64').toString('utf-8');
    return this.dictService.badDict(word);
  }

  /**
   * 根据单词，获取词典的内容
   * @param word
   * @returns
   */
  @Get(':word')
  async getDict(@Param('word') encodedWord: string): Promise<DictDto> {
    const word = Buffer.from(encodedWord, 'base64').toString('utf-8');
    const data = await this.dictService.getByWord(word);
    if (data == null) {
      throw new NotFoundException('未找到单词');
    }
    return data;
  }

  /**
   * 根据单词，获取词典的内容
   * @param word
   * @returns
   */
  @Get(':word/pron-url')
  async getDictPronUrl(
    @Param('word') encodedWord: string,
  ): Promise<DictPronDto> {
    const word = Buffer.from(encodedWord, 'base64').toString('utf-8');
    const pronUrl = await this.dictService.getPronUrl(word);
    return {
      pronUrl,
    };
  }
}
