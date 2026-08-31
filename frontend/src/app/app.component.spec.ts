import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent, RouterTestingModule],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('has the application title', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance.title).toEqual('emv-chatbot-frontend');
  });

  it('renders the routed view through the outlet', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    // The shell is only a router outlet; pages are rendered by the router.
    expect(fixture.nativeElement.querySelector('router-outlet')).toBeTruthy();
  });
});
