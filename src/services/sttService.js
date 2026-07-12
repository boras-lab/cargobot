const path = require('path');
const fs = require('fs-extra');
const { execFile } = require('child_process');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const { detectLanguage } = require('../utils/language');
const { getLogger } = require('../utils/logger');

ffmpeg.setFfmpegPath(ffmpegPath);

function convertToWav(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .audioChannels(1)
      .audioFrequency(16000)
      .audioCodec('pcm_s16le')
      .format('wav')
      .on('end', () => resolve(outputPath))
      .on('error', reject)
      .save(outputPath);
  });
}

function runPythonWhisper({ pythonPath, scriptPath, modelSize, wavPath, prompt, language }) {
  return new Promise((resolve, reject) => {
    const args = [scriptPath, '--model', modelSize, '--audio', wavPath];
    if (prompt) {
      args.push('--prompt', prompt);
    }
    if (language) {
      args.push('--language', language);
    }
    execFile(
      pythonPath,
      args,
      {
        timeout: 180000,
        maxBuffer: 1024 * 1024 * 20,
        env: {
          ...process.env,
          PYTHONIOENCODING: 'utf-8',
        },
      },
      (error, stdout, stderr) => {
        if (error) {
          error.message = `${error.message}\nSTDERR: ${stderr}`;
          return reject(error);
        }

        try {
          const parsed = JSON.parse(stdout.trim() || '{}');
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          resolve(parsed);
        } catch (parseError) {
          parseError.message = `Не удалось разобрать JSON от STT: ${parseError.message}\nSTDOUT: ${stdout}\nSTDERR: ${stderr}`;
          reject(parseError);
        }
      }
    );
  });
}

async function transcribeAudio(inputPath, config) {
  const logger = getLogger();
  await fs.ensureDir(config.audio.wavDir);

  const wavPath = path.join(
    config.audio.wavDir,
    `${path.basename(inputPath, path.extname(inputPath))}.wav`
  );

  logger.info(`Конвертация аудио в WAV: ${inputPath}`);
  await convertToWav(inputPath, wavPath);

  logger.info(`Запуск Faster-Whisper: model=${config.stt.modelSize}`);

  try {
    const result = await runPythonWhisper({
      pythonPath: config.stt.pythonPath,
      scriptPath: config.stt.scriptPath,
      modelSize: config.stt.modelSize || 'medium',
      prompt: 'Приняли, отправили, қабылдады, жіберді, штук, дана, кг, метр, коробка, қорап, мешок, қап, ящик, паллет, алма, мефедрон, кабель, 1, 2, 3, 4, 5, 10, 20.',
      wavPath,
    });

    const text = (result.text || '').trim();

    if (!text || text.length < config.stt.minTextLength) {
      return {
        success: false,
        provider: 'faster-whisper',
        language: result.language || config.report.defaultLanguage,
        text: text,
        confidence: result.confidence || 0,
        alternatives: [result],
        wavPath,
      };
    }

    return {
      success: true,
      provider: 'faster-whisper',
      language: result.language || config.report.defaultLanguage,
      text: text,
      confidence: result.confidence || 0,
      alternatives: [result],
      wavPath,
    };
  } catch (error) {
    logger.error(`Ошибка Faster-Whisper: ${error.message}`);
    return {
      success: false,
      provider: 'faster-whisper',
      language: config.report.defaultLanguage,
      text: '',
      confidence: 0,
      alternatives: [],
      wavPath,
      error: error.message,
    };
  }
}

module.exports = {
  transcribeAudio,
};
