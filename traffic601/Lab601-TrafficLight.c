#include "DSP2833x_Device.h"     // DSP2833x Headerfile Include File
#include "DSP2833x_Examples.h"   // DSP2833x Examples Include File
#include "ICETEK-CTR.h"

#define ICETEKCTRLR *(int *)0x208007
#define nStatusNSGreenEWRed 160
#define nStatusNSFlashEWRed 184
#define nStatusNSYellowEWRed 200
#define nStatusNSRedEWYellow 216
#define nStatusNSRedEWGreen 376
#define nStatusNSRedEWFlash 400
#define nStatusNSRedEWYellow1 416
#define nStatusNSYellowEWRed1 432
#define nTotalTime 448
#define nStatusHold 160
#define statusNSGreenEWRed 0
#define statusNSFlashEWRed 1
#define statusNSYellowEWRed 2
#define statusNSRedEWYellow 3
#define statusNSRedEWGreen 4
#define statusNSRedEWFlash 5
#define statusHold 6


void InitICETEKF28335Ae(void);
void Delay(unsigned int nTime);
void SetLEDArray1(int nNumber);
void timer0_interrupt_configure(void);
void Xint_configure(void);
interrupt void cpu_timer0_isr(void);
interrupt void XINT3_isr(void);

unsigned int uWork,nTimeCount,nTimeMS;
unsigned int uLightStatusEW,uLightStatusSN;
unsigned int bHold;
unsigned int nScanCode;
char buffer[2]={"0"};

void main(void)
{
	int nWork1,nWork2,nWork3,nWork4;
	int nNowStatus,nOldStatus,nOldTimeCount,nSaveTimeCount,nSaveStatus;
	int bSuccess;

	nTimeCount=0; bHold=0;
	uLightStatusEW=uLightStatusSN=0;
	nNowStatus=0; nOldStatus=1; nOldTimeCount=0;

	InitICETEKF28335Ae();			//初始化：DSP主频、GPIO、中断向量、中断使能
	timer0_interrupt_configure();	//定时器和中断配置
	Xint_configure();				//外部中断配置

	bSuccess=ICETEKCTR_InitCTR(ICETEKCTRModeTeachingResearch); //初始化ICETEK-CTR：教研模式
	while ( bSuccess ); // 如果初始化ICETEK-CTR错误，停止运行，可观察bSuccess取值查找初始化失败原因
	ICETEKCTRGR|=0x10;  // 打开中断
	StartCpuTimer0();   // 启动定时器0

    // 根据计时器计数切换状态
	// 根据状态设置计数和交通灯状态
    for(;;)
	{
		if ( bHold && nNowStatus==statusHold )
		{
			if ( nTimeCount>=nStatusHold )
			{
				nNowStatus=nSaveStatus;
				nTimeCount=nSaveTimeCount;
				bHold=0;
			}
		}
		else if ( nTimeCount<nStatusNSGreenEWRed )	nNowStatus=statusNSGreenEWRed;
		else if ( nTimeCount<nStatusNSFlashEWRed )	nNowStatus=statusNSFlashEWRed;
		else if ( nTimeCount<nStatusNSYellowEWRed )	nNowStatus=statusNSYellowEWRed;
		else if ( nTimeCount<nStatusNSRedEWYellow )	nNowStatus=statusNSRedEWYellow;
		else if ( nTimeCount<nStatusNSRedEWGreen )	nNowStatus=statusNSRedEWGreen;
		else if ( nTimeCount<nStatusNSRedEWFlash )	nNowStatus=statusNSRedEWFlash;
		else if ( nTimeCount<nStatusNSRedEWYellow1 )	nNowStatus=statusNSRedEWYellow;
		else if ( nTimeCount<nStatusNSYellowEWRed1 )	nNowStatus=statusNSYellowEWRed;

		if ( nNowStatus==nOldStatus )
		{
			switch ( nNowStatus )
			{
				case statusNSFlashEWRed:
					nWork1=nTimeCount-nStatusNSGreenEWRed;
					nWork2=nStatusNSYellowEWRed-nStatusNSFlashEWRed;
					nWork3=nWork2/3;
					nWork4=nWork3/2;
					if ( nWork1>=0 && nWork2>0 && nWork3>0 && nWork4>0 )
						uLightStatusSN=( (nWork1%nWork3)<=nWork4 )?(0x49):(0x40);
					break;
				case statusNSRedEWFlash:
					nWork1=nTimeCount-nStatusNSRedEWGreen;
					nWork2=nStatusNSRedEWYellow1-nStatusNSRedEWFlash;
					nWork3=nWork2/3;
					nWork4=nWork3/2;
					if ( nWork1>=0 && nWork2>0 && nWork3>0 && nWork4>0 )
						uLightStatusEW=( (nWork1%nWork3)<=nWork4 )?(0x09):(0x00);
					break;
				case statusNSGreenEWRed:
					nWork1=nStatusNSGreenEWRed/20;
					if ( nWork1>0 )
					{
						nWork2=20-nTimeCount/nWork1;
						if ( bHold )
						{
							if ( nWork2>10 )
							{
								nTimeCount=nWork1*10;
								nWork2=10;
							}
						}
						if ( nOldTimeCount!=nWork2 )
						{
							nOldTimeCount=nWork2;
							SetLEDArray1(nWork2);
						}
					}
					break;
				case statusNSRedEWGreen:
					nWork1=(nStatusNSRedEWGreen-nStatusNSRedEWYellow)/20;
					if ( nWork1>0 )
					{
						nWork2=20-(nTimeCount-nStatusNSRedEWYellow)/nWork1;
						if ( bHold )
						{
							if ( nWork2>10 )
							{
								nTimeCount=nStatusNSRedEWYellow+nWork1*10;
								nWork2=10;
							}
						}
						if ( nOldTimeCount!=nWork2 )
						{
							nOldTimeCount=nWork2;
							SetLEDArray1(nWork2);
						}
					}
					break;
				case statusHold:
					nWork1=nStatusHold/20;
					if ( nWork1>0 )
					{
						nWork2=20-nTimeCount/nWork1;
						if ( nOldTimeCount!=nWork2 )
						{
							nOldTimeCount=nWork2;
							SetLEDArray1(nWork2);
						}
					}
					break;
			}
		}
		else
		{
			if ( bHold )
			{
				nSaveStatus=nNowStatus;
				nSaveTimeCount=nTimeCount;
				nNowStatus=statusHold;
				nTimeCount=0;
				if ( nSaveStatus==statusNSFlashEWRed || nSaveStatus==statusNSYellowEWRed )
				{
					nSaveStatus=statusNSRedEWGreen;
					nSaveTimeCount=nStatusNSRedEWYellow;
				}
				else if ( nSaveStatus==statusNSRedEWFlash || nSaveStatus==statusNSRedEWYellow )
				{
					nSaveStatus=statusNSGreenEWRed;
					nSaveTimeCount=0;
				}
			}
			nOldStatus=nNowStatus;
			switch ( nNowStatus )
			{
				case statusNSGreenEWRed:
					uLightStatusEW=0x24; uLightStatusSN=0x49;//东西红灯、南北绿灯
					SetLEDArray1(20);
					break;
				case statusNSFlashEWRed:
					uLightStatusEW=0x24; uLightStatusSN=0x49;//东西红灯、南北绿灯
					SetLEDArray1(0);
					break;
				case statusNSYellowEWRed:
					uLightStatusEW=0x24; uLightStatusSN=0x52;//东西红灯、南北黄灯
					SetLEDArray1(20);
					break;
				case statusNSRedEWYellow:
					uLightStatusEW=0x12; uLightStatusSN=0x64;//东西黄灯、南北红灯
					SetLEDArray1(20);
					break;
				case statusNSRedEWGreen:
					uLightStatusEW=0x09; uLightStatusSN=0x64;//东西绿灯、南北红灯
					SetLEDArray1(20);
					break;
				case statusNSRedEWFlash:
					uLightStatusEW=0x09; uLightStatusSN=0x64;//东西绿灯、南北红灯
					SetLEDArray1(0);
					break;
				case statusHold:
					uLightStatusEW=0x24; uLightStatusSN=0x64;//东西红灯、南北红灯
					SetLEDArray1(20);
					break;
			}
		}
		ICETEKCTRLR=uLightStatusEW; ICETEKCTRLR=uLightStatusSN;	// 设置交通灯状态
		nScanCode=ICETEKCTR_GetKey();	// 读键盘扫描码
		if ( nScanCode==9 )	break;
	 }
}

interrupt void cpu_timer0_isr(void)
{
   //CpuTimer0.InterruptCount++;
   // Acknowledge this interrupt to receive more interrupts from group 1
   PieCtrlRegs.PIEACK.all = PIEACK_GROUP1;//清除应答位
   CpuTimer0Regs.TCR.bit.TIF = 1;//清除中断标志位
   CpuTimer0Regs.TCR.bit.TRB = 1;//重载定时器相关寄存器
   nTimeMS++;
	if ( nTimeMS>=5 )
	{
		nTimeMS=0;
		nTimeCount++;
		nTimeCount%=nTotalTime;
	}
}

interrupt void XINT3_isr(void)
{
	PieCtrlRegs.PIEACK.all = PIEACK_GROUP12;
	bHold=1;
}

void InitICETEKF28335Ae()
{
   InitSysCtrl();
   InitXintf16Gpio();
   DINT;
   InitPieCtrl();
   IER = 0x0000;
   IFR = 0x0000;
   InitPieVectTable();
}

void Delay(unsigned int nDelay)
{
	int ii,jj,kk=0;
	for ( ii=0;ii<nDelay;ii++ )
	{
		for ( jj=0;jj<64;jj++ )
		{
			kk++;
		}
	}
}

// 设置LCD显示内容
void SetLEDArray1(int nNumber)
{
	int ShowNumber;

    ShowNumber=nNumber/2;
    if(ShowNumber>9)  ShowNumber=0;
    buffer[0]=ShowNumber+'0';
    ICETEKCTR_LCDPutString(buffer,0,LCDLINE0);
}
void timer0_interrupt_configure(void)
{
	EALLOW;  // This is needed to write to EALLOW protected registers
	PieVectTable.TINT0 = &cpu_timer0_isr;
	EDIS;    // This is needed to disable write to EALLOW protected registers

	CpuTimer0.RegsAddr = &CpuTimer0Regs;
	// Initialize timer period to maximum:
	CpuTimer0Regs.PRD.all  = 0xffff;
	//CpuTimer0Regs.PRDH.all  = 0xffff;
	// Initialize pre-scale counter to divide by 1 (SYSCLKOUT):
	CpuTimer0Regs.TPR.all  = 0xff09;
	CpuTimer0Regs.TIM.all  = 0xffff;
	//CpuTimer0Regs.TIMH.all  = 0xffff;
	CpuTimer0Regs.TPRH.all = 0;
	// Make sure timer is stopped:
	CpuTimer0Regs.TCR.bit.TSS = 1;
	CpuTimer0Regs.TCR.bit.SOFT = 1;
	CpuTimer0Regs.TCR.bit.FREE = 1;
	// Reload all counter register with period value:
	CpuTimer0Regs.TCR.bit.TRB = 1;
	CpuTimer0Regs.TCR.bit.TIE = 1;
	// Reset interrupt counters:
	CpuTimer0.InterruptCount = 0;

	// Enable CPU INT1 which is connected to CPU-Timer 0:
   IER |= M_INT1;

   // Enable TINT0 in the PIE: Group 1 interrupt 7
   PieCtrlRegs.PIEIER1.bit.INTx7 = 1;

   // Enable global Interrupts and higher priority real-time debug events:
   EINT;   // Enable Global interrupt INTM
   ERTM;   // Enable Global realtime interrupt DBGM
}


void Xint_configure(void)
{
	 EALLOW;  // This is needed to write to EALLOW protected registers
	 PieVectTable.XINT3 = &XINT3_isr;
	 EDIS;    // This is needed to disable write to EALLOW protected registers

	 IER |= M_INT12;// Enable CPU INT12:

	 PieCtrlRegs.PIEIER12.bit.INTx1= 1; //Enable TINT12 in the PIE: Group 12 interrupt 1
	 PieCtrlRegs.PIEACK.all = 0xFFFF;   // Enables PIE to drive a pulse into the CPU

	 EALLOW;
	 GpioCtrlRegs.GPBMUX2.bit.GPIO61=0;      // GPIO functionality GPIO61
	 GpioCtrlRegs.GPBDIR.bit.GPIO61=0;       //GPIO61 are inputs
	 GpioCtrlRegs.GPBQSEL2.bit.GPIO61=0;     // GPIO61 Synch to SYSCLKOUT
	 GpioIntRegs.GPIOXINT3SEL.bit.GPIOSEL=61;//Select GPIO61 interrupt input source
	 XIntruptRegs.XINT3CR.bit.POLARITY=0;    //Positive edge triggered
	 XIntruptRegs.XINT3CR.bit.ENABLE=1;      //enable
	 EDIS;

	 EINT;   // Enable Global interrupt INTM
	 ERTM;   // Enable Global realtime interrupt DBGM
}

