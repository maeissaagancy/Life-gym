import nodemailer from 'nodemailer';
import type { ChallengePurpose } from './authChallenge.ts';
export async function sendAuthCode(email:string,code:string,purpose:ChallengePurpose){
 const {SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASSWORD,SMTP_FROM}=process.env;
 const port=Number(SMTP_PORT||465);
 if(!SMTP_HOST||!SMTP_USER||!SMTP_PASSWORD||!SMTP_FROM||![465,587].includes(port))throw new Error('SMTP configuration missing');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||/[\r\n]/.test(email)||!/^\d{6}$/.test(code))throw new Error('Invalid email payload');
 const transport=nodemailer.createTransport({host:SMTP_HOST,port,secure:port===465,requireTLS:port===587,auth:{user:SMTP_USER,pass:SMTP_PASSWORD},tls:{minVersion:'TLSv1.2',rejectUnauthorized:true},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000});
 const subjects={staff_mfa:'رمز تسجيل دخول الإدارة',password_reset:'رمز استعادة كلمة المرور',email_verify:'رمز تأكيد البريد الإلكتروني'};
 try{
 await transport.sendMail({from:SMTP_FROM,to:email,subject:'LIFE GYM | '+subjects[purpose],text:'رمز التحقق: '+code+'\nصالح لمدة خمس دقائق. لا تشارك الرمز مع أي شخص. إذا لم تطلبه فتجاهل الرسالة.'});
 }finally{transport.close();}
}
